import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { findBrowserExecutable, stopServer } from './browserQaHelpers.mjs'

/**
 * Runs every browser QA script against its own gateway and web server, on free ports and with an
 * empty temporary database. Nothing that already listens on port 4000 or 5174 is ever used.
 * QA_BASE_URL is the only way to test another server; start that one with its own test gateway.
 */
const qaScripts = [
  'qa:accessibility',
  'qa:assistant',
  'qa:attachments',
  'qa:crud-matrix',
  'qa:import-attachments',
  'qa:data-safety',
  'qa:editors',
  'qa:vendors',
  'qa:network',
  'qa:operator',
  'qa:templates',
  'qa:documents',
  'qa:exports',
  'qa:field',
  'qa:forms-matrix',
  'qa:interactions',
  'qa:integrations',
  'qa:import',
  'qa:review',
  'qa:product',
  'qa:tags',
  'qa:rc',
  'qa:workspace-sync',
]

if (process.env.CHROME_PATH && !existsSync(process.env.CHROME_PATH)) {
  console.error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`)
  process.exit(1)
}
if (!findBrowserExecutable()) {
  if (process.env.QA_ALLOW_NO_BROWSER !== 'true') {
    console.error('No Chrome, Chromium or Edge found, so the browser QA cannot run. Install one or set CHROME_PATH. '
      + 'Set QA_ALLOW_NO_BROWSER=true to skip the browser QA on purpose.')
    process.exit(1)
  }
  console.log(JSON.stringify({ status: 'skipped', reason: 'No browser is installed and QA_ALLOW_NO_BROWSER=true.', scripts: qaScripts }, null, 2))
  process.exit(0)
}

const children = []
let stateDir
let baseUrl = process.env.QA_BASE_URL
try {
  if (!baseUrl) baseUrl = await startIsolatedApplication()
  else if (!(await isInfraBinder(baseUrl))) throw new Error(`QA_BASE_URL does not serve the InfraBinder sources: ${baseUrl}`)

  const failedScripts = []
  for (const script of qaScripts) {
    if (process.env.QA_FORCE_FAILURE_SCRIPT === script) {
      writeFailureArtifact(script, 99, 'Intentional QA artifact verification')
      throw new Error(`Intentional failure for ${script}`)
    }
    try {
      await runNpmScript(script)
    } catch (error) {
      console.error(error.message)
      failedScripts.push(script)
    }
  }

  if (failedScripts.length) throw new Error(`Browser QA failed: ${failedScripts.join(', ')}`)
  console.log(JSON.stringify({ status: 'passed', baseUrl, scripts: qaScripts }, null, 2))
} finally {
  await Promise.all(children.map(async (child) => {
    if (child.exitCode !== null || child.signalCode !== null) return
    const exited = once(child, 'exit')
    await stopServer(child)
    await exited
  }))
  if (stateDir) await rm(stateDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}

async function startIsolatedApplication() {
  stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-qa-gateway-'))
  const gatewayUrl = `http://127.0.0.1:${await freePort()}`
  const webUrl = `http://127.0.0.1:${await freePort()}`
  const gateway = start(['--import', 'tsx', 'src/index.ts'], {
    ...withoutGatewaySettings(process.env),
    NODE_ENV: 'test',
    PORT: new URL(gatewayUrl).port,
    STATE_DIR: stateDir,
    // server/.env belongs to a developer and may point at real data.
    DOTENV_CONFIG_PATH: join(stateDir, 'no-environment-file'),
    SESSION_SECRET: 'qa-only-session-secret-with-at-least-thirty-two-characters',
    SESSION_COOKIE_SECURE: 'false',
    CORS_ORIGIN: webUrl,
  }, join(process.cwd(), 'server'))
  await waitUntilReady(`${gatewayUrl}/api/ready`, gateway, isReady)
  const web = start(['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', new URL(webUrl).port, '--strictPort'], {
    ...process.env,
    VITE_API_PROXY_TARGET: gatewayUrl,
  })
  await waitUntilReady(`${webUrl}/`, web, isInfraBinder)
  return `${webUrl}/`
}

function withoutGatewaySettings(environment) {
  return Object.fromEntries(Object.entries(environment)
    .filter(([name]) => !/^(?:PORT$|SESSION_|LOCAL_A|OWNER_|ENTRA_|HOMELAB_|SYNC_|CORS_|TRUST|GATEWAY_|ALLOW_|PUBLIC_APP_URL$|STATE_DIR$|DOTENV_)/.test(name)))
}

function start(args, env, cwd = process.cwd()) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(child)
  child.stdout.on('data', (chunk) => process.stdout.write(chunk))
  child.stderr.on('data', (chunk) => process.stderr.write(chunk))
  return child
}

async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  probe.close()
  await once(probe, 'close')
  return port
}

async function runNpmScript(script) {
  const options = { stdio: 'inherit', env: { ...process.env, QA_BASE_URL: baseUrl } }
  const child = process.platform === 'win32'
    ? spawn('cmd.exe', ['/c', 'npm', 'run', script], options)
    : spawn('npm', ['run', script], options)
  const [code] = await once(child, 'exit')
  if (code === 0) return
  writeFailureArtifact(script, code, 'Browser QA child process failed')
  throw new Error(`${script} failed with exit code ${code}`)
}

function writeFailureArtifact(script, exitCode, reason) {
  const artifactDirectory = join(process.cwd(), 'qa-artifacts')
  mkdirSync(artifactDirectory, { recursive: true })
  writeFileSync(join(artifactDirectory, `${script.replace(':', '-')}-failure.json`), JSON.stringify({ script, exitCode, reason, baseUrl, failedAt: new Date().toISOString(), reproduction: `npm run ${script}` }, null, 2))
}

async function waitUntilReady(url, child, isUp) {
  const started = Date.now()
  while (Date.now() - started < 180_000) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`InfraBinder server for ${url} exited before readiness (${child.exitCode ?? child.signalCode})`)
    }
    if (await isUp(url)) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`InfraBinder did not become reachable at ${url}`)
}

async function isReady(url) {
  try {
    return (await fetch(url)).ok
  } catch {
    return false
  }
}

/** Serves the InfraBinder sources, which also proves that it is a development server. */
async function isInfraBinder(url) {
  try {
    const responses = await Promise.all(['/', '/src/App.tsx', '/src/app/AppViewRouter.tsx', '/src/app/AppWorkspaceToolRoutes.tsx'].map((path) => fetch(new URL(path, url))))
    if (!responses.every((response) => response.ok)) return false
    const [, app, router, routes] = await Promise.all(responses.map((response) => response.text()))
    return app.includes('function App') && app.includes('AppShell') && router.includes('renderWorkspaceToolView') && routes.includes('WorkspacesOverview')
  } catch {
    return false
  }
}
