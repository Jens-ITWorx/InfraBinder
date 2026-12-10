import { spawn } from 'node:child_process'
import { stopServer } from './browserQaHelpers.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'

let server
try {
  const alreadyRunning = await isInfraBinderReachable(baseUrl)
  if (!alreadyRunning) {
    server = spawnCommand('npx', ['vite', '--host', '127.0.0.1', '--port', '5174', '--strictPort'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    })
    server.stdout.on('data', (chunk) => process.stdout.write(chunk))
    server.stderr.on('data', (chunk) => process.stderr.write(chunk))
    await waitForInfraBinder(baseUrl)
  }

  await runNpmScript('qa:rc')
  console.log(JSON.stringify({ status: 'passed', baseUrl, scripts: ['qa:rc'] }, null, 2))
} finally {
  if (server) await stopServer(server)
}

async function runNpmScript(script) {
  await new Promise((resolve, reject) => {
    const child = spawnCommand('npm', ['run', script], {
      stdio: 'inherit',
      env: { ...process.env, QA_BASE_URL: baseUrl },
    })
    child.on('exit', (code) => {
      if (code === 0) resolve(undefined)
      else reject(new Error(`${script} failed with exit code ${code}`))
    })
  })
}

async function waitForInfraBinder(url) {
  const started = Date.now()
  while (Date.now() - started < 20_000) {
    if (await isInfraBinderReachable(url)) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`InfraBinder dev server did not become reachable at ${url}`)
}

async function isInfraBinderReachable(url) {
  try {
    const response = await fetch(url)
    if (!response.ok) return false
    await response.text()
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

function spawnCommand(command, args, options) {
  if (process.platform === 'win32') {
    return spawn('cmd.exe', ['/c', command, ...args], options)
  }
  return spawn(command, args, options)
}
