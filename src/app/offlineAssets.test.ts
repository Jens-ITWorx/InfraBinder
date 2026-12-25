import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
import { listOfflineAssets, withOfflineAssets } from '../../vite.offline'

const worker = readFileSync('public/sw.js', 'utf8')

function startWorker(source: string, stored: string[]) {
  const origin = 'https://infrabinder.example.test'
  const entries = new Set(stored)
  const cache = {
    addAll: vi.fn(async (paths: string[]) => { paths.forEach((path) => entries.add(path)) }),
    keys: async () => [...entries].map((path) => ({ url: origin + path })),
    delete: async (request: { url: string }) => entries.delete(new URL(request.url).pathname),
  }
  const handlers = new Map<string, (event: unknown) => void>()
  runInNewContext(source, {
    URL, Set,
    caches: { open: async () => cache, keys: async () => ['infrabinder-local-shell-v3', 'infrabinder-local-shell-v2'], delete: async () => true },
    self: { location: { origin }, clients: { claim: vi.fn() }, skipWaiting: vi.fn(), addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler) },
  })
  const run = async (type: string) => {
    let done: Promise<unknown> = Promise.resolve()
    handlers.get(type)!({ waitUntil: (promise: Promise<unknown>) => { done = promise } })
    await done
  }
  return { entries, run }
}

describe('offline copy of a release', () => {
  it('lists the code, styles and fonts of the build, not its pictures', () => {
    expect(listOfflineAssets(['index.html', 'assets/App-1.js', 'assets/index-2.css', 'assets/inter-3.woff2', 'assets/hero-4.jpg', 'assets/App-1.js.map']))
      .toEqual(['/assets/App-1.js', '/assets/index-2.css', '/assets/inter-3.woff2'])
  })

  it('stores every view when the worker installs, visited or not', async () => {
    const { entries, run } = startWorker(withOfflineAssets(worker, ['/assets/App-2.js', '/assets/NetworkView-2.js']), [])
    await run('install')
    expect([...entries]).toEqual(expect.arrayContaining(['/index.html', '/assets/App-2.js', '/assets/NetworkView-2.js']))
  })

  it('drops the code of earlier releases and keeps the rest', async () => {
    const { entries, run } = startWorker(withOfflineAssets(worker, ['/assets/App-2.js']), ['/index.html', '/assets/App-1.js', '/assets/App-2.js', '/pwa-icon.svg'])
    await run('activate')
    expect([...entries]).toEqual(['/index.html', '/assets/App-2.js', '/pwa-icon.svg'])
  })

  it('stops the build when the worker has no place for the list', () => {
    expect(() => withOfflineAssets('self.x = 1', [])).toThrow('BUILD_ASSETS')
  })
})
