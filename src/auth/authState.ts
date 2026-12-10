import { createContext } from 'react'
import type { AuthIdentity, AuthServerConfig, UserProfile } from './authClient'

export type SessionState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'authenticated'; identity: AuthIdentity; profile: UserProfile }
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
  signOut: () => Promise<void>
  setProfile: (profile: UserProfile) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
