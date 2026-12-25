import { AuthError, type AuthResult, type UserProfile } from './authClient'

const rememberedKey = 'infrabinder-last-session'
const pendingSignOutKey = 'infrabinder-sign-out-pending'
const rememberedForMs = 30 * 86_400_000

export type RememberedSession = AuthResult & { signedInAt: number }

type Gateway = {
  fetchSession: () => Promise<(AuthResult & { authenticated: true }) | { authenticated: false }>
  logout: () => Promise<unknown>
}

export type BootstrapResult =
  | ({ status: 'authenticated' } & AuthResult)
  | { status: 'signed-out' }
  | { status: 'unreachable'; remembered: RememberedSession | null }

/**
 * Keeps who signed in last, so the local workspaces of that account can be
 * opened when the gateway is out of reach. Signing out removes it.
 */
export function rememberSession({ identity, profile }: AuthResult, now = Date.now()) {
  const kept: UserProfile = { ...profile, apiKeys: [] }
  write(rememberedKey, JSON.stringify({ identity, profile: kept, signedInAt: now }))
  // A sign-out that was still waiting belongs to the session before this one.
  remove(pendingSignOutKey)
}

export function readRememberedSession(now = Date.now()): RememberedSession | null {
  try {
    const session = JSON.parse(localStorage.getItem(rememberedKey) ?? 'null') as RememberedSession | null
    if (!session?.identity?.email || !session.identity.provider || !session.profile?.preferences) return null
    return now - session.signedInAt < rememberedForMs ? session : null
  } catch {
    return null
  }
}

export function forgetSession() {
  remove(rememberedKey)
}

/** Other tabs receive this as a storage event when the user signs out here. */
export function isSignOutEvent(event: StorageEvent) {
  return event.key === rememberedKey && event.newValue === null
}

export function isUnreachable(error: unknown) {
  return !(error instanceof AuthError) || error.status >= 500
}

export async function bootstrapSession(gateway: Gateway): Promise<BootstrapResult> {
  try {
    if (localStorage.getItem(pendingSignOutKey)) {
      await endGatewaySession(gateway.logout)
      localStorage.removeItem(pendingSignOutKey)
    }
    const session = await gateway.fetchSession()
    if (session.authenticated) return { status: 'authenticated', identity: session.identity, profile: session.profile }
  } catch (error) {
    if (isUnreachable(error)) return { status: 'unreachable', remembered: readRememberedSession() }
  }
  // Expired or ended elsewhere: offline access ends with it. The record is
  // emptied, not removed, because removal closes the other tabs (isSignOutEvent).
  if (readRememberedSession()) write(rememberedKey, 'null')
  return { status: 'signed-out' }
}

/** Signs out here at once; without a connection the gateway follows at the next contact. */
export async function signOutOf(logout: Gateway['logout']) {
  try {
    await endGatewaySession(logout)
  } catch (error) {
    if (!isUnreachable(error)) throw error
    write(pendingSignOutKey, '1')
  }
  forgetSession()
}

async function endGatewaySession(logout: Gateway['logout']) {
  try {
    await logout()
  } catch (error) {
    if (!(error instanceof AuthError && error.status === 401)) throw error
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Offline access is a convenience; signing in must not depend on it.
  }
}

function remove(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Without localStorage nothing was kept either.
  }
}
