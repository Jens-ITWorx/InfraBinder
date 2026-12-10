export type ServiceWorkerStatus = 'unsupported' | 'registering' | 'ready' | 'updated' | 'offline-ready' | 'error'

export interface ServiceWorkerRegistrationHandlers {
  onStatus?: (status: ServiceWorkerStatus) => void
  onUpdateAvailable?: () => void
}

const CURRENT_SHELL_CACHE = 'infrabinder-local-shell-v3'
const SHELL_CACHE_PREFIX = 'infrabinder-local-shell-'

/**
 * Runs before AuthProvider can issue its first session request. Older workers
 * cached API responses without varying on cookies, so their caches must be
 * removed before authentication bootstrap rather than waiting for v3's
 * activate event.
 */
export async function prepareServiceWorkerSecurityUpgrade(): Promise<void> {
  // Vite modules retain their URLs between edits. A cache-first worker can
  // otherwise serve incompatible versions of the app during development.
  if (import.meta.env.DEV && 'serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.getRegistration()
    if (registration?.active?.scriptURL === new URL('/sw.js', location.origin).href) {
      await registration.unregister()
      if (navigator.serviceWorker.controller) location.reload()
    }
    return
  }
  if ('caches' in window) {
    const keys = await window.caches.keys()
    await Promise.all(
      keys
        .filter((key) => key.startsWith(SHELL_CACHE_PREFIX) && key !== CURRENT_SHELL_CACHE)
        .map((key) => window.caches.delete(key)),
    )
  }
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      await registration.update()
    } catch {
      // Cache removal above is the security boundary. Offline installation can
      // retry later through PwaStatus if registration is temporarily blocked.
    }
  }
}

export function registerServiceWorker({ onStatus, onUpdateAvailable }: ServiceWorkerRegistrationHandlers = {}) {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) {
    onStatus?.('unsupported')
    return
  }

  onStatus?.('registering')
  const register = () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        onStatus?.('ready')
        if (registration.waiting) {
          onStatus?.('updated')
          onUpdateAvailable?.()
        }
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing
          if (!worker) return
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              onStatus?.('updated')
              onUpdateAvailable?.()
            }
            if (worker.state === 'activated') onStatus?.('offline-ready')
          })
        })
      })
      .catch(() => onStatus?.('error'))
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}
