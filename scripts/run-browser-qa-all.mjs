import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { findBrowserExecutable, stopServer } from './browserQaHelpers.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const qaScripts = [
  'qa:accessibility',
  'qa:assistant',
  'qa:attachments',
  'qa:crud-matrix',
  'qa:import-attachments',
  'qa:data-safety',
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
  'qa:product',
  'qa:tags',
  'qa:rc',
  'qa:workspace-sync',
]

if (process.env.CI && !findBrowserExecutable()) {
  console.log(JSON.stringify({
    status: 'skipped',
    reason: 'No Chrome, Chromium, or Edge executable is installed in the CI runner image.',
    scripts: qaScripts,
  }, null, 2))
  process.exit(0)
}

let server
let gateway
let gatewayStateDir
try {
  const gatewayUrl = 'http://127.0.0.1:4000/api/ready'
  if (!(await isInfraBinderReachable(gatewayUrl, false))) {
    gatewayStateDir = mkdtempSync(join(tmpdir(), 'infrabinder-qa-gateway-'))
    gateway = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
      cwd: join(process.cwd(), 'server'),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NODE_ENV: 'test',
        PORT: '4000',
        STATE_DIR: gatewayStateDir,
        SESSION_SECRET: 'qa-only-session-secret-with-at-least-thirty-two-characters',
        SESSION_COOKIE_SECURE: 'false',
        CORS_ORIGIN: 'http://127.0.0.1:5174',
      },
    })
    gateway.stdout.on('data', (chunk) => process.stdout.write(chunk))
    gateway.stderr.on('data', (chunk) => process.stderr.write(chunk))
    await waitForInfraBinder(gatewayUrl, gateway, false)
  }
  const alreadyRunning = await isInfraBinderReachable(baseUrl)
  if (!alreadyRunning) {
    server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5174', '--strictPort'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    })
    server.stdout.on('data', (chunk) => process.stdout.write(chunk))
    server.stderr.on('data', (chunk) => process.stderr.write(chunk))
    await waitForInfraBinder(baseUrl, server)
  }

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
  await Promise.all([server, gateway].filter(Boolean).map(async (child) => {
    if (child.exitCode !== null || child.signalCode !== null) return
    const exited = once(child, 'exit')
    await stopServer(child)
    await exited
  }))
  if (gatewayStateDir) await rm(gatewayStateDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}

async function runNpmScript(script) {
  await new Promise((resolve, reject) => {
    const child = spawnCommand('npm', ['run', script], {
      stdio: 'inherit',
      env: { ...process.env, QA_BASE_URL: baseUrl },
    })
    child.on('exit', (code) => {
      if (code === 0) resolve(undefined)
      else {
        writeFailureArtifact(script, code, 'Browser QA child process failed')
        reject(new Error(`${script} failed with exit code ${code}`))
      }
    })
  })
}

function writeFailureArtifact(script, exitCode, reason) {
  const artifactDirectory = join(process.cwd(), 'qa-artifacts')
  mkdirSync(artifactDirectory, { recursive: true })
  writeFileSync(join(artifactDirectory, `${script.replace(':', '-')}-failure.json`), JSON.stringify({ script, exitCode, reason, baseUrl, failedAt: new Date().toISOString(), reproduction: `npm run ${script}` }, null, 2))
}

async function waitForInfraBinder(url, child, requireSources = true) {
  const started = Date.now()
  while (Date.now() - started < 180_000) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`InfraBinder server for ${url} exited before readiness (${child.exitCode ?? child.signalCode})`)
    }
    if (await isInfraBinderReachable(url, requireSources)) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`InfraBinder dev server did not become reachable at ${url}`)
}

async function isInfraBinderReachable(url, requireSources = true) {
  try {
    const response = await fetch(url)
    if (!response.ok) return false
    await response.text()
    if (!requireSources) return true
    const appSourceResponse = await fetch(new URL('/src/App.tsx', url))
    if (!appSourceResponse.ok) return false
    const appSource = await appSourceResponse.text()
    const routerSourceResponse = await fetch(new URL('/src/app/AppViewRouter.tsx', url))
    if (!routerSourceResponse.ok) return false
    const routerSource = await routerSourceResponse.text()
    const workspaceRoutesResponse = await fetch(new URL('/src/app/AppWorkspaceToolRoutes.tsx', url))
    if (!workspaceRoutesResponse.ok) return false
    const workspaceRoutesSource = await workspaceRoutesResponse.text()
    return appSource.includes('function App')
      && appSource.includes('AppShell')
      && routerSource.includes('renderWorkspaceToolView')
      && workspaceRoutesSource.includes('WorkspacesOverview')
  } catch {
    return false
  }
}

function commandName(name) {
  return process.platform === 'win32' ? `${name}.cmd` : name
}

function spawnCommand(command, args, options) {
  if (process.platform === 'win32') {
    return spawn('cmd.exe', ['/c', command, ...args], options)
  }
  return spawn(commandName(command), args, options)
}
