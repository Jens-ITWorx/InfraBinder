import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.cwd()
const vitePath = join(root, 'node_modules/vite/bin/vite.js')
const { clickButton, expectVisibleText, resolveBrowserExecutable, waitForServer } = await import(pathToFileURL(join(root, 'scripts/browserQaHelpers.mjs')))
const { createBrowserQaSession, openCommandPaletteItem } = await import(pathToFileURL(join(root, 'scripts/browserQaScenarios.mjs')))
const bcrypt = createRequire(join(root, 'server/package.json'))('bcryptjs')
const executablePath = resolveBrowserExecutable()
const directory = await mkdtemp(join(tmpdir(), 'infrabinder-sync-drill-'))
const email = 'workspace-sync-drill@example.com'
const password = randomBytes(20).toString('hex')
const passphrase = randomBytes(20).toString('hex')
const marker = 'Fictitious browser sync drill capture evidence'
const ownMarker = 'Fictitious note written in the second browser before pulling'
const processes = []
let browser

try {
  const gatewayPort = await freePort()
  const webPort = await freePort()
  const baseUrl = 'http://127.0.0.1:' + webPort
  const gatewayUrl = 'http://127.0.0.1:' + gatewayPort
  start(['--import', 'tsx', 'src/index.ts'], join(root, 'server'), {
    NODE_ENV: 'test',
    PORT: String(gatewayPort),
    GATEWAY_BIND_HOST: '127.0.0.1',
    STATE_DIR: directory,
    CORS_ORIGIN: baseUrl,
    LOCAL_AUTH_ENABLED: 'true',
    LOCAL_ADMIN_EMAIL: email,
    LOCAL_ADMIN_PASSWORD_HASH: bcrypt.hashSync(password, 4),
    HOMELAB_ALLOWED_EMAILS: 'excluded-from-homelab@example.com',
    SESSION_SECRET: randomBytes(32).toString('hex'),
    SESSION_COOKIE_SECURE: 'false',
    ENTRA_TENANT_ID: '',
    ENTRA_CLIENT_ID: '',
  })
  start([vitePath, '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], root, { VITE_API_PROXY_TARGET: gatewayUrl })
  await waitForServer([gatewayUrl + '/api/ready'], 120_000)
  await waitForServer([baseUrl], 120_000)

  const first = await createBrowserQaSession({ baseUrl, executablePath })
  browser = first.browser
  const pageA = first.page
  const pageB = await (await browser.newContext()).newPage()
  pageA.setDefaultTimeout(60_000)
  pageB.setDefaultTimeout(60_000)

  await signIn(pageA, baseUrl)
  await openSync(pageA)
  await expectVisibleText(pageA, 'No encrypted server copy of this workspace exists yet.', { timeout: 60_000 })
  await push(pageA, 0, 201)
  await expectVisibleText(pageA, 'Encrypted workspace synchronized as version 1.', { timeout: 60_000 })
  console.log('Browser A uploaded version 1')

  // A browser that could not read the list must not mistake that for "no server copy yet".
  const pageC = await (await browser.newContext()).newPage()
  pageC.setDefaultTimeout(60_000)
  const uploads = []
  pageC.on('request', request => { if (request.method() === 'PUT') uploads.push(request.url()) })
  await pageC.route('**/api/sync/workspaces', route => route.abort())
  await signIn(pageC, baseUrl)
  await openSync(pageC)
  await fillPassphrase(pageC, passphrase)
  await pageC.unroute('**/api/sync/workspaces')
  await clickButton(pageC, 'Sync encrypted copy')
  await expectVisibleText(pageC, 'A server copy of this workspace exists already. Pull it first; your own changes are kept.', { timeout: 60_000 })
  assert.deepEqual(uploads, [], 'Nothing may be uploaded over a copy this browser has not seen')
  await pageC.context().close()

  await signIn(pageB, baseUrl)
  await openSync(pageB)
  await expectVisibleText(pageB, 'Encrypted server copy available.', { timeout: 60_000 })
  await fillPassphrase(pageB, passphrase)
  assert.equal(await pageB.getByRole('button', { name: 'Sync encrypted copy' }).isEnabled(), false, 'Fresh browser must first apply the existing version')
  await clickButton(pageB, 'Pull and verify')
  await expectVisibleText(pageB, 'Remote version 1 decrypted and verified.', { timeout: 60_000 })
  await clickButton(pageB, 'Apply verified version')
  await expectVisibleText(pageB, 'Remote version 1 applied.', { timeout: 60_000 })
  // Browser B reads the server status before browser A uploads, so it does not know about version 2.
  await capture(pageB, ownMarker)
  await pageB.goto(baseUrl + '/settings')
  await openSync(pageB)
  await expectVisibleText(pageB, 'Encrypted server copy available.', { timeout: 60_000 })
  await capture(pageA, marker)
  await pageA.goto(baseUrl + '/settings')
  await openSync(pageA)
  await expectVisibleText(pageA, 'Encrypted server copy available.', { timeout: 60_000 })
  await push(pageA, 1, 200)
  await expectVisibleText(pageA, 'Encrypted workspace synchronized as version 2.', { timeout: 60_000 })
  console.log('Browser A uploaded version 2 with the fictitious record')

  await push(pageB, 1, 409)
  await expectVisibleText(pageB, 'Someone else uploaded a newer version.', { timeout: 60_000 })
  await clickButton(pageB, 'Refresh status')
  await pageB.getByText('v2', { exact: true }).waitFor({ state: 'visible', timeout: 60_000 })
  await expectVisibleText(pageB, 'The gateway has a version that this browser has not seen.', { timeout: 60_000 })
  assert.equal(await pageB.getByRole('button', { name: 'Sync encrypted copy' }).isEnabled(), false, 'Refreshing remote status must not implicitly accept the new base version')
  await pageB.reload()
  await openSync(pageB)
  await expectVisibleText(pageB, 'The gateway has a version that this browser has not seen.', { timeout: 60_000 })
  await fillPassphrase(pageB, passphrase)
  assert.equal(await pageB.getByRole('button', { name: 'Sync encrypted copy' }).isEnabled(), false, 'Reload must preserve the previous accepted version')
  await fillPassphrase(pageB, 'incorrect-passphrase-for-fixture')
  await clickButton(pageB, 'Pull and verify')
  await expectVisibleText(pageB, 'Could not decrypt backup. Check the passphrase and file contents.', { timeout: 60_000 })
  assert.equal(await pageB.getByRole('button', { name: 'Apply verified version' }).count(), 0)
  await fillPassphrase(pageB, passphrase)
  await clickButton(pageB, 'Pull and verify')
  await expectVisibleText(pageB, 'Remote version 2 decrypted and verified.', { timeout: 60_000 })
  await clickButton(pageB, 'Apply verified version')
  await expectVisibleText(pageB, 'Remote version 2 applied.', { timeout: 60_000 })
  await push(pageB, 2, 200)
  await expectVisibleText(pageB, 'Encrypted workspace synchronized as version 3.', { timeout: 60_000 })
  await clickButton(pageB, 'Capture Inbox')
  await expectVisibleText(pageB, marker, { timeout: 60_000 })
  await expectVisibleText(pageB, ownMarker, { timeout: 60_000 })
  await pageB.reload()
  await expectVisibleText(pageB, marker, { timeout: 60_000 })
  console.log('PASSED: independent browser sessions, ciphertext upload, stale 409, refresh/reload guard, explicit apply that keeps local notes, and successful resync')
} finally {
  if (browser) await browser.close()
  await Promise.all(processes.map(child => new Promise(resolve => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve()
    child.once('exit', resolve)
    child.kill()
  })))
  await rm(directory, { recursive: true, force: true })
}

async function signIn(page, url) {
  await page.goto(url + '/settings')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await clickButton(page, 'Sign in')
}

async function capture(page, text) {
  await openCommandPaletteItem(page, 'Quick capture note', 'command-palette-item-create-capture')
  await page.getByRole('textbox', { name: 'Raw note' }).fill(text)
  await page.getByRole('button', { name: 'Save capture' }).click()
  await expectVisibleText(page, text, { timeout: 60_000 })
}

async function openSync(page) {
  await page.getByRole('button', { name: /^Advanced/ }).click()
  await expectVisibleText(page, 'Encrypted workspace synchronization', { timeout: 60_000 })
}

async function fillPassphrase(page, value) {
  await page.getByLabel('Workspace encryption passphrase').fill(value)
}

async function push(page, baseVersion, expectedStatus) {
  await fillPassphrase(page, passphrase)
  const [response] = await Promise.all([
    page.waitForResponse(response => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/sync/workspaces/ws-acme'),
    clickButton(page, 'Sync encrypted copy'),
  ])
  const body = response.request().postDataJSON()
  assert.equal(response.status(), expectedStatus)
  assert.equal(body.baseVersion, baseVersion)
  assert.match(body.checksum, /^[a-f0-9]{64}$/)
  assert(!JSON.stringify(body).includes(marker))
  assert(!JSON.stringify(body).includes(passphrase))
}

function start(args, cwd, env) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.on('data', output => process.stdout.write(output))
  child.stderr.on('data', output => process.stderr.write(output))
  processes.push(child)
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      server.close(error => error ? reject(error) : resolve(port))
    })
  })
}
