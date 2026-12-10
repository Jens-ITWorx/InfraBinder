import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepareServiceWorkerSecurityUpgrade } from './registerServiceWorker'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('service-worker security upgrade', () => {
  it('purges a populated legacy shell cache before an auth bootstrap can read it', async () => {
    vi.stubEnv('DEV', false)
    const storedCaches = new Map<string, Map<string, unknown>>([
      ['infrabinder-local-shell-v2', new Map([['/api/auth/session', { authenticated: true, canAccessHomelab: true }]])],
      ['infrabinder-local-shell-v3', new Map([['/index.html', '<html />']])],
    ])
    const registration = { update: vi.fn(() => Promise.resolve()) }
    const cacheApi = {
      keys: vi.fn(() => Promise.resolve([...storedCaches.keys()])),
      delete: vi.fn((key: string) => Promise.resolve(storedCaches.delete(key))),
    }
    const serviceWorker = { register: vi.fn(() => Promise.resolve(registration)) }
    vi.stubGlobal('window', { caches: cacheApi })
    vi.stubGlobal('navigator', { serviceWorker })

    await prepareServiceWorkerSecurityUpgrade()

    expect(storedCaches.has('infrabinder-local-shell-v2')).toBe(false)
    expect(storedCaches.has('infrabinder-local-shell-v3')).toBe(true)
    expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js', { updateViaCache: 'none' })
    expect(registration.update).toHaveBeenCalledOnce()
  })

  it('unregisters an existing app worker before loading development modules', async () => {
    vi.stubEnv('DEV', true)
    const registration = {
      active: { scriptURL: 'http://localhost:5174/sw.js' },
      unregister: vi.fn().mockResolvedValue(true),
    }
    const serviceWorker = { getRegistration: vi.fn().mockResolvedValue(registration), controller: registration.active, register: vi.fn() }
    const reload = vi.fn()
    vi.stubGlobal('navigator', { serviceWorker })
    vi.stubGlobal('location', { origin: 'http://localhost:5174', reload })

    await prepareServiceWorkerSecurityUpgrade()

    expect(registration.unregister).toHaveBeenCalledOnce()
    expect(reload).toHaveBeenCalledOnce()
    expect(serviceWorker.register).not.toHaveBeenCalled()
  })
})
