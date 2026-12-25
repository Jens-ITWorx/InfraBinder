import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer, get, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { expect, it, vi } from 'vitest'
import { createShutdown } from './shutdown.ts'

const serverDirectory = fileURLToPath(new URL('../', import.meta.url))

function listen(server: Server): Promise<string> {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)))
}

function status(url: string): Promise<number | string> {
  return new Promise((resolve) => get(url, { agent: false }, (response) => resolve(response.resume().statusCode ?? 0)).on('error', (error: NodeJS.ErrnoException) => resolve(error.code ?? 'error')))
}

it('finishes running requests, refuses new ones and then closes the store', async () => {
  const order: string[] = []
  let answer: (() => void) | undefined
  const server = createServer((_req, res) => { answer = () => { order.push('answered'); res.end() } })
  const url = await listen(server)
  const running = status(url)
  await vi.waitFor(() => expect(answer).toBeDefined())
  await new Promise<void>((resolve) => {
    const shutdown = createShutdown({ server, graceMs: 5_000, closeStore: () => order.push('closed'), exit: (code) => { order.push(`exit ${code}`); resolve() } })
    shutdown('SIGTERM')
    shutdown('SIGTERM')
    void status(url).then((result) => { order.push(String(result)); answer!() })
  })
  expect(await running).toBe(200)
  expect(order).toEqual(['ECONNREFUSED', 'answered', 'closed', 'exit 0'])
}, 15_000)

it('does not wait forever for a request that never ends', async () => {
  const server = createServer(() => undefined)
  const url = await listen(server)
  const hanging = status(url)
  await vi.waitFor(async () => expect(await new Promise((resolve) => server.getConnections((_error, count) => resolve(count)))).toBe(1))
  await new Promise<void>((resolve) => createShutdown({ server, graceMs: 100, closeStore: () => undefined, exit: () => resolve() })('SIGTERM'))
  expect(await hanging).toBe('ECONNRESET')
}, 15_000)

it('leaves a complete database file without a write-ahead log when the gateway is stopped', async () => {
  const stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-shutdown-'))
  // Windows cannot deliver SIGTERM to a child process, so the process raises it itself.
  const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', "await import('./src/index.ts'); process.stdin.once('data', () => process.emit('SIGTERM', 'SIGTERM'))"], {
    cwd: serverDirectory,
    env: { ...process.env, NODE_ENV: 'test', STATE_DIR: stateDir, PORT: '0' },
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  const exited = new Promise((resolve) => child.once('exit', resolve))
  try {
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += chunk
      if (String(chunk).includes('gateway.started')) child.stdin.write('stop\n')
    })
    expect(await exited).toBe(0)
    expect(output).toContain('gateway.stopping')
    const database = join(stateDir, 'infrabinder.sqlite')
    expect(existsSync(`${database}-wal`)).toBe(false)
    const reopened = new DatabaseSync(database, { readOnly: true })
    try { expect(reopened.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()).toEqual({ version: 6 }) }
    finally { reopened.close() }
  } finally {
    child.kill()
    await exited
    rmSync(stateDir, { recursive: true, force: true })
  }
}, 120_000)
