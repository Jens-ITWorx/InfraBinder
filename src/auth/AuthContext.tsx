import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  fetchAuthConfig,
  fetchSession,
  loginLocal as apiLoginLocal,
  loginEntraDemo,
  loginEntraWithToken,
  logout as apiLogout,
  type AuthResult,
  type AuthServerConfig,
  type UserProfile,
} from './authClient'
import { acquireEntraIdToken, consumeEntraRedirectToken } from './msalClient'
import { AuthContext, type AuthContextValue, type SessionState } from './authState'
import { bootstrapSession, isSignOutEvent, rememberSession, signOutOf, type RememberedSession } from './offlineAccess'
import { currentBrowserStorageScope } from '../lib/browserStorageScope'

const DEMO_MODE_KEY = 'infrabinder-demo-mode'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({ status: 'loading' })
  const [serverConfig, setServerConfig] = useState<AuthServerConfig | null>(null)
  const [serverReachable, setServerReachable] = useState(true)
  const [remembered, setRemembered] = useState<RememberedSession | null>(null)

  const startSession = useCallback((result: AuthResult) => {
    sessionStorage.removeItem(DEMO_MODE_KEY)
    rememberSession(result)
    setServerReachable(true)
    setSession({ status: 'authenticated', identity: result.identity, profile: result.profile })
  }, [])

  useEffect(() => {
    const compact = session.status === 'authenticated' && session.profile.preferences.compactView
    document.documentElement.dataset.density = compact ? 'compact' : 'comfortable'
  }, [session])

  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      let reachable = true
      let config: AuthServerConfig | null = null
      try {
        config = await fetchAuthConfig()
        if (!cancelled) setServerConfig(config)
      } catch {
        reachable = false
      }
      if (cancelled) return

      // An Entra redirect or entitlement failure does not mean the local
      // gateway is unavailable. Keep local sign-in and the public demo usable;
      // the session probe below remains the source of truth for connectivity.
      if (config?.entraConfigured) {
        try {
          const idToken = await consumeEntraRedirectToken(config)
          if (idToken) {
            const result = await loginEntraWithToken(idToken)
            if (!cancelled) startSession(result)
            return
          }
        } catch {
          // Return to the regular sign-in screen. A rejected or cancelled Entra
          // flow must not disable the independent local authentication path.
        }
      }
      setServerReachable(reachable)

      // An explicit public demo stays public after reload, even if another
      // tab has since acquired an authenticated gateway cookie.
      if (sessionStorage.getItem(DEMO_MODE_KEY) === '1') {
        setSession({ status: 'demo' })
        return
      }

      const result = await bootstrapSession({ fetchSession, logout: apiLogout })
      if (cancelled) return
      if (result.status === 'authenticated') return startSession(result)
      if (result.status === 'unreachable') {
        setServerReachable(false)
        setRemembered(result.remembered)
      }
      setSession({ status: 'unauthenticated' })
    }
    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [startSession])

  // Signing out in one tab also closes the workspaces that are open in another.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (isSignOutEvent(event)) setSession((current) => current.status === 'authenticated' ? { status: 'unauthenticated' } : current)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const openOffline = useCallback(() => {
    if (!remembered) return
    sessionStorage.removeItem(DEMO_MODE_KEY)
    setSession({ status: 'authenticated', identity: remembered.identity, profile: remembered.profile, offline: true })
  }, [remembered])

  const reconnect = useCallback(async () => {
    const result = await bootstrapSession({ fetchSession, logout: apiLogout })
    if (result.status !== 'authenticated') return false
    startSession(result)
    return true
  }, [startSession])

  const offline = session.status === 'authenticated' && Boolean(session.offline)
  useEffect(() => {
    if (!offline) return
    const onOnline = () => { void reconnect() }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [offline, reconnect])

  const loginLocal = useCallback(async (email: string, password: string) => {
    startSession(await apiLoginLocal(email, password))
  }, [startSession])

  const loginEntra = useCallback(
    async (demoEmail?: string) => {
      if (serverConfig?.entraConfigured) {
        const idToken = await acquireEntraIdToken(serverConfig)
        startSession(await loginEntraWithToken(idToken))
        return
      }
      startSession(await loginEntraDemo(demoEmail || ''))
    },
    [serverConfig, startSession],
  )

  const enterDemo = useCallback(() => {
    sessionStorage.setItem(DEMO_MODE_KEY, '1')
    setSession({ status: 'demo' })
  }, [])

  const signOut = useCallback(async () => {
    if (session.status === 'authenticated') {
      await signOutOf(apiLogout)
      setRemembered(null)
      // Restricted records do not stay behind for the next person at this browser.
      const { clearRestrictedWorkspace } = await import('../lib/restrictedWorkspace')
      await clearRestrictedWorkspace(currentBrowserStorageScope())
    }
    sessionStorage.removeItem(DEMO_MODE_KEY)
    setSession({ status: 'unauthenticated' })
  }, [session.status])

  const setProfile = useCallback((profile: UserProfile) => {
    setSession((current) =>
      current.status === 'authenticated' ? { ...current, profile } : current,
    )
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const identity = session.status === 'authenticated' ? session.identity : null
    const profile = session.status === 'authenticated' ? session.profile : null
    return {
      session,
      serverConfig,
      serverReachable,
      identity,
      profile,
      canAccessHomelab: identity?.provider === 'entra' && identity.canAccessHomelab,
      loginLocal,
      loginEntra,
      enterDemo,
      remembered,
      openOffline,
      reconnect,
      signOut,
      setProfile,
    }
  }, [session, serverConfig, serverReachable, loginLocal, loginEntra, enterDemo, remembered, openOffline, reconnect, signOut, setProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
