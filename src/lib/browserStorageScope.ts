/** One browser document owns one storage scope, including outstanding async writes. */
export type BrowserStorageScope = 'demo' | 'entra-demo' | 'authenticated' | 'homelab' | `account-${string}`

export type StorageIdentity = { provider: string; email: string; canAccessHomelab: boolean }
/** Stores from releases that shared one store between accounts. */
export type SharedStore = 'homelab' | 'authenticated'

type StoreOwners = Partial<Record<SharedStore | 'homelabCopiedBy', string>>
const ownersKey = 'infrabinder-store-owners'

let documentScope: BrowserStorageScope | undefined

/** Stable per account; it only has to keep stores apart, so it is not a cryptographic hash. */
export function accountKey(identity: Pick<StorageIdentity, 'provider' | 'email'>) {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (const character of `${identity.provider}:${identity.email.trim().toLowerCase()}`) {
    const code = character.codePointAt(0)!
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return `${(b >>> 0).toString(36)}${(a >>> 0).toString(36)}`
}

export function readStoreOwners(): StoreOwners {
  try {
    return JSON.parse(localStorage.getItem(ownersKey) ?? '{}') as StoreOwners
  } catch {
    return {}
  }
}

export function claimStore(store: keyof StoreOwners, identity: StorageIdentity) {
  localStorage.setItem(ownersKey, JSON.stringify({ ...readStoreOwners(), [store]: accountKey(identity) }))
}

/**
 * Every signed-in account has its own store. The two shared stores of earlier
 * releases stay with the account that claimed them; the unsuffixed one goes to
 * the first account that is entitled to Homelab, as before.
 */
export function scopeForIdentity(identity: StorageIdentity | null, owners = readStoreOwners()): BrowserStorageScope {
  if (!identity) return 'demo'
  if (identity.provider === 'entra-demo') return 'entra-demo'
  const key = accountKey(identity)
  if (owners.homelab === key || (!owners.homelab && identity.provider === 'entra' && identity.canAccessHomelab)) return 'homelab'
  return owners.authenticated === key ? 'authenticated' : `account-${key}`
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
  // The original browser profile's database keeps its name.
  return scope === 'homelab' ? base : `${base}-${scope}`
}
