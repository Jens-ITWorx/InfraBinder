import { createContext } from 'react'
import type { AuthIdentity, AuthServerConfig, UserProfile } from './authClient'
import type { RememberedSession } from './offlineAccess'

export type SessionState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  /** `offline`: local workspaces of the last account, opened without the gateway. */
  | { status: 'authenticated'; identity: AuthIdentity; profile: UserProfile; offline?: boolean }
  | { status: 'demo' }

export type AuthContextValue = {
  session: SessionState
  serverConfig: AuthServerConfig | null
  serverReachable: boolean
  identity: AuthIdentity | null
  profile: UserProfile | null
  canAccessHomelab: boolean
  loginLocal: (email: string, password: string) => Promise<void>
  loginEntra: (demoEmail?: string) => Promise<void>
  enterDemo: () => void
  /** Set when the gateway is out of reach and this browser knows who signed in last. */
  remembered: RememberedSession | null
  openOffline: () => void
  /** Resolves to false when the gateway still cannot be reached or wants a new sign-in. */
  reconnect: () => Promise<boolean>
  signOut: () => Promise<void>
  setProfile: (profile: UserProfile) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
