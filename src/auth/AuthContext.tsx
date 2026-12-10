import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AuthError,
  fetchAuthConfig,
  fetchSession,
  loginLocal as apiLoginLocal,
  loginEntraDemo,
  loginEntraWithToken,
  logout as apiLogout,
  type AuthServerConfig,
  type UserProfile,
} from './authClient'
import { acquireEntraIdToken, consumeEntraRedirectToken } from './msalClient'
import { AuthContext, type AuthContextValue, type SessionState } from './authState'

const DEMO_MODE_KEY = 'infrabinder-demo-mode'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({ status: 'loading' })
  const [serverConfig, setServerConfig] = useState<AuthServerConfig | null>(null)
  const [serverReachable, setServerReachable] = useState(true)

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
            sessionStorage.removeItem(DEMO_MODE_KEY)
            if (!cancelled) setSession({ status: 'authenticated', identity: result.identity, profile: result.profile })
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

      try {
        const result = await fetchSession()
        if (result.authenticated) {
          if (!cancelled) setSession({ status: 'authenticated', identity: result.identity, profile: result.profile })
          return
        }
      } catch (error) {
        if (error instanceof AuthError && error.status !== 401) reachable = false
      }
      if (cancelled) return
      setServerReachable((prev) => prev && reachable)

      setSession({ status: 'unauthenticated' })
    }
    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  const loginLocal = useCallback(async (email: string, password: string) => {
    const result = await apiLoginLocal(email, password)
    sessionStorage.removeItem(DEMO_MODE_KEY)
    setServerReachable(true)
    setSession({ status: 'authenticated', identity: result.identity, profile: result.profile })
  }, [])

  const loginEntra = useCallback(
    async (demoEmail?: string) => {
      if (serverConfig?.entraConfigured) {
        const idToken = await acquireEntraIdToken(serverConfig)
        const result = await loginEntraWithToken(idToken)
        sessionStorage.removeItem(DEMO_MODE_KEY)
        setSession({ status: 'authenticated', identity: result.identity, profile: result.profile })
        return
      }
      const email = demoEmail || ''
      const result = await loginEntraDemo(email)
      sessionStorage.removeItem(DEMO_MODE_KEY)
      setSession({ status: 'authenticated', identity: result.identity, profile: result.profile })
    },
    [serverConfig],
  )

  const enterDemo = useCallback(() => {
    sessionStorage.setItem(DEMO_MODE_KEY, '1')
    setSession({ status: 'demo' })
  }, [])

  const signOut = useCallback(async () => {
    if (session.status === 'authenticated') {
      try {
        await apiLogout()
      } catch (error) {
        if (!(error instanceof AuthError && error.status === 401)) throw error
      }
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
      signOut,
      setProfile,
    }
  }, [session, serverConfig, serverReachable, loginLocal, loginEntra, enterDemo, signOut, setProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
