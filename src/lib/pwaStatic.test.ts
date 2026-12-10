import { describe, expect, it, vi } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'

const root = process.cwd()

describe('PWA offline shell assets', () => {
  it('defines an installable local-first web manifest', () => {
    const manifestPath = join(root, 'public/manifest.webmanifest')
    expect(existsSync(manifestPath)).toBe(true)
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      name: string
      short_name: string
      start_url: string
      scope: string
      display: string
      icons: Array<{ src: string; purpose?: string }>
    }

    expect(manifest.name).toBe('InfraBinder by ITWorx')
    expect(manifest.short_name).toBe('InfraBinder')
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons.some((icon) => icon.src === '/pwa-icon.svg' && icon.purpose?.includes('maskable'))).toBe(true)
  })

  it('ships an offline fallback that does not promise sync or backend storage', () => {
    const offline = read('public/offline.html')

    expect(offline).toContain('InfraBinder is offline')
    expect(offline).toContain('browser-local data')
    expect(offline).not.toMatch(/\b(sync|cloud|server database|account)\b/i)
  })

  it('registers a conservative same-origin service worker', () => {
    const worker = read('public/sw.js')
    const registration = read('src/app/registerServiceWorker.ts')

    expect(worker).toContain("const CACHE_NAME = 'infrabinder-local-shell-v3'")
    expect(worker).toContain("'/offline.html'")
    expect(worker).toContain('event.request.mode === \'navigate\'')
    expect(worker).toContain('requestUrl.origin !== self.location.origin')
    expect(worker).toContain("requestUrl.pathname === '/api'")
    expect(worker).toContain("requestUrl.pathname.startsWith('/api/')")
    expect(worker).toContain('CACHEABLE_DESTINATIONS.has(event.request.destination)')
    expect(worker).toContain("response.headers.get('content-type')?.includes('text/html')")
    expect(worker).not.toMatch(/\b(push|sync|periodicSync|Notification)\b/)
    expect(registration).toContain("navigator.serviceWorker.register('/sw.js')")
    expect(read('src/main.tsx')).toContain('await prepareServiceWorkerSecurityUpgrade()')
    expect(registration).toContain('onUpdateAvailable')
  })

  it('leaves identity-scoped API requests outside the service-worker response path', async () => {
    const handlers = new Map<string, (event: unknown) => void>()
    const cacheMatch = vi.fn(() => Promise.resolve(undefined))
    runInNewContext(read('public/sw.js'), {
      URL,
      fetch: vi.fn(() => Promise.resolve({ status: 200, type: 'basic', clone: vi.fn() })),
      caches: { match: cacheMatch, open: vi.fn(() => Promise.resolve({ put: vi.fn(() => Promise.resolve()) })), keys: vi.fn() },
      self: {
        location: { origin: 'https://infrabinder.example.test' },
        clients: { claim: vi.fn() },
        skipWaiting: vi.fn(),
        addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler),
      },
    })

    const respondWith = vi.fn()
    const fetchHandler = handlers.get('fetch')!
    fetchHandler({
      request: { method: 'GET', url: 'https://infrabinder.example.test/api/homelab/data', mode: 'navigate', destination: 'document' },
      respondWith,
    })
    expect(respondWith).not.toHaveBeenCalled()
    expect(cacheMatch).not.toHaveBeenCalled()

    fetchHandler({
      request: { method: 'GET', url: 'https://infrabinder.example.test/gateway/session', mode: 'cors', destination: '' },
      respondWith,
    })
    expect(respondWith).not.toHaveBeenCalled()
    expect(cacheMatch).not.toHaveBeenCalled()

    fetchHandler({
      request: { method: 'GET', url: 'https://infrabinder.example.test/assets/app.js', mode: 'cors', destination: 'script' },
      respondWith,
    })
    expect(respondWith).toHaveBeenCalledOnce()
    await respondWith.mock.calls[0][0]
  })

})

function read(path: string) {
  return readFileSync(join(root, path), 'utf8')
}
