const CACHE_NAME = 'infrabinder-local-shell-v3'
const APP_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/pwa-icon.svg',
]
// The build fills in the scripts, styles and fonts of this release (vite.offline.ts).
const BUILD_ASSETS = []
const CACHEABLE_DESTINATIONS = new Set(['style', 'script', 'font', 'image', 'manifest'])

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll([...APP_SHELL, ...BUILD_ASSETS]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => caches.open(CACHE_NAME))
      .then((cache) => cache.keys().then((requests) => Promise.all(requests.filter(isFromEarlierRelease).map((request) => cache.delete(request)))))
      .then(() => self.clients.claim()),
  )
})

function isFromEarlierRelease(request) {
  const { pathname } = new URL(request.url)
  return pathname.startsWith('/assets/') && BUILD_ASSETS.length > 0 && !BUILD_ASSETS.includes(pathname) && !/\.(?:png|jpe?g|svg|webp)$/.test(pathname)
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const requestUrl = new URL(event.request.url)
  if (requestUrl.origin !== self.location.origin) return

  // Authentication, profile, workspace and Homelab responses are identity-scoped
  // and must always pass through to the network. Cache Storage does not vary
  // entries by cookie, so caching these responses could replay one session's
  // data after logout or an account switch.
  if (requestUrl.pathname === '/api' || requestUrl.pathname.startsWith('/api/')) return

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy))
          }
          return response
        })
        .catch(() => caches.match('/index.html').then((cached) => cached || caches.match('/offline.html'))),
    )
    return
  }

  // Cache only static browser subresources. Programmatic fetch/XHR requests
  // have an empty destination and stay network-only even when a deployment
  // uses a same-origin API prefix other than /api.
  if (!CACHEABLE_DESTINATIONS.has(event.request.destination)) return

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') return response
        const copy = response.clone()
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy))
        return response
      })
    }),
  )
})
