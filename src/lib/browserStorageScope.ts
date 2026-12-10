/** One browser document owns one storage scope, including outstanding async writes. */
export type BrowserStorageScope = 'demo' | 'entra-demo' | 'authenticated' | 'homelab'

let documentScope: BrowserStorageScope | undefined

export function scopeForIdentity(identity: { provider: string; canAccessHomelab: boolean } | null): BrowserStorageScope {
  if (!identity) return 'demo'
  if (identity.provider === 'entra-demo') return 'entra-demo'
  return identity.provider === 'entra' && identity.canAccessHomelab ? 'homelab' : 'authenticated'
}

export function bindBrowserStorageScope(scope: BrowserStorageScope) {
  if (documentScope && documentScope !== scope) return false
  documentScope = scope
  return true
}

export function currentBrowserStorageScope(): BrowserStorageScope {
  return documentScope ?? 'demo'
}

export function scopedStorageName(base: string, scope = currentBrowserStorageScope()) {
  // An entitled session retains the original browser profile's database.
  return scope === 'homelab' ? base : `${base}-${scope}`
}
