import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createFakeLocalStorage } from '../lib/testing/fakeBrowserStorage'
import { bootstrapSession, forgetSession, isSignOutEvent, readRememberedSession, rememberSession, signOutOf } from './offlineAccess'
import { AuthError, type AuthResult } from './authClient'

const result: AuthResult = {
  identity: { email: 'jo@example.com', name: 'Jo', jobTitle: '', provider: 'entra', mfa: true, canAccessHomelab: true },
  profile: { email: 'jo@example.com', name: 'Jo', jobTitle: '', avatarUrl: '', preferences: { compactView: true }, apiKeys: [{ id: 'k', label: 'k', tokenHint: 'ib_1', createdAt: '', status: 'active', expiresAt: null, lastUsedAt: null, scopes: [], workspaceIds: [] }], lastPasswordChangeAt: '' },
}
const day = 86_400_000
const offline = () => Promise.reject(new TypeError('Failed to fetch'))

let local: ReturnType<typeof createFakeLocalStorage>
beforeEach(() => {
  local = createFakeLocalStorage()
  vi.stubGlobal('localStorage', local.storage)
})
afterEach(() => vi.unstubAllGlobals())

it('remembers who signed in for 30 days, without API key details', () => {
  rememberSession(result, 0)
  expect(readRememberedSession(29 * day)?.identity).toEqual(result.identity)
  expect(readRememberedSession(29 * day)?.profile.apiKeys).toEqual([])
  expect(readRememberedSession(31 * day)).toBeNull()
  forgetSession()
  expect(readRememberedSession(1)).toBeNull()
})

it('ignores a damaged or incomplete record', () => {
  local.storage.setItem('infrabinder-last-session', '{"identity":{}}')
  expect(readRememberedSession()).toBeNull()
  local.storage.setItem('infrabinder-last-session', 'x')
  expect(readRememberedSession()).toBeNull()
})

it('offers the local data only when the gateway cannot be reached', async () => {
  rememberSession(result)
  expect(await bootstrapSession({ fetchSession: offline, logout: offline })).toMatchObject({ status: 'unreachable', remembered: { identity: result.identity } })
  expect(await bootstrapSession({ fetchSession: () => Promise.reject(new AuthError('Bad gateway', 502)), logout: offline })).toMatchObject({ status: 'unreachable' })
  expect(await bootstrapSession({ fetchSession: () => Promise.resolve({ authenticated: false as const }), logout: offline })).toEqual({ status: 'signed-out' })
  expect(await bootstrapSession({ fetchSession: () => Promise.reject(new AuthError('Expired', 401)), logout: offline })).toEqual({ status: 'signed-out' })
})

it('signs out without a connection and finishes at the gateway before the next session', async () => {
  rememberSession(result)
  await signOutOf(offline)
  expect(readRememberedSession()).toBeNull()
  const calls: string[] = []
  const logout = async () => { calls.push('logout'); return { ok: true } }
  const fetchSession = async () => { calls.push('session'); return calls.includes('logout') ? { authenticated: false as const } : { ...result, authenticated: true as const } }
  expect(await bootstrapSession({ fetchSession, logout })).toEqual({ status: 'signed-out' })
  expect(calls).toEqual(['logout', 'session'])
  await bootstrapSession({ fetchSession, logout })
  expect(calls).toEqual(['logout', 'session', 'session'])
})

it('does not resume a session while an earlier sign-out is still unconfirmed', async () => {
  await signOutOf(offline)
  const fetchSession = async () => ({ ...result, authenticated: true as const })
  expect(await bootstrapSession({ fetchSession, logout: offline })).toEqual({ status: 'unreachable', remembered: null })
})

it('reports a gateway that refuses to sign out', async () => {
  rememberSession(result)
  await expect(signOutOf(() => Promise.reject(new AuthError('Forbidden', 403)))).rejects.toThrow('Forbidden')
  expect(readRememberedSession()).not.toBeNull()
  await signOutOf(() => Promise.reject(new AuthError('Expired', 401)))
  expect(readRememberedSession()).toBeNull()
})

it('does not end a new session because of a sign-out that came before it', async () => {
  await signOutOf(offline)
  rememberSession(result)
  const logout = vi.fn(async () => ({ ok: true }))
  expect(await bootstrapSession({ fetchSession: async () => ({ ...result, authenticated: true as const }), logout })).toMatchObject({ status: 'authenticated' })
  expect(logout).not.toHaveBeenCalled()
})

it('ends offline access once the gateway says that nobody is signed in, without closing other tabs', async () => {
  rememberSession(result)
  await bootstrapSession({ fetchSession: () => Promise.resolve({ authenticated: false as const }), logout: offline })
  expect(readRememberedSession()).toBeNull()
  const newValue = local.storage.getItem('infrabinder-last-session')
  expect(isSignOutEvent({ key: 'infrabinder-last-session', newValue } as StorageEvent)).toBe(false)
})
