import { SignJWT, jwtVerify, type JWTPayload } from 'jose'
import { randomUUID } from 'node:crypto'
import { canAccessHomelab, canonicalAccountEmail, config } from '../config.ts'
import { getSessionVersion, isSessionRevoked, registerSession, validateAndTouchSession } from '../data/store.ts'

export type AuthProvider = 'local' | 'entra' | 'entra-demo'

export type Identity = {
  sub: string
  email: string
  name: string
  jobTitle: string
  provider: AuthProvider
  tenantId?: string
  mfa: boolean
  canAccessHomelab: boolean
  sessionId?: string
  sessionExpiresAt?: string
}

const secretKey = new TextEncoder().encode(config.session.secret)

function providerCanAccessHomelab(provider: AuthProvider, email: string): boolean {
  // Demo identities are permanently confined to fictitious workspaces, even
  // when a caller supplies an email address that is on the real allowlist.
  return provider === 'entra' && canAccessHomelab(email)
}

export function buildIdentity(input: {
  sub: string
  email: string
  name: string
  jobTitle?: string
  provider: AuthProvider
  tenantId?: string
  mfa?: boolean
}): Identity {
  const email = canonicalAccountEmail(input.email)
  return {
    sub: input.sub,
    email,
    name: input.name.trim().slice(0, 100) || email,
    jobTitle: (input.jobTitle ?? '').trim().slice(0, 120),
    provider: input.provider,
    tenantId: input.tenantId,
    mfa: input.mfa ?? false,
    canAccessHomelab: providerCanAccessHomelab(input.provider, email),
  }
}

export async function signSession(identity: Identity): Promise<string> {
  const jti = randomUUID()
  const expiresAt = new Date(Date.now() + config.session.ttlSeconds * 1000).toISOString()
  const token = await new SignJWT({
    email: identity.email,
    name: identity.name,
    jobTitle: identity.jobTitle,
    provider: identity.provider,
    tenantId: identity.tenantId,
    mfa: identity.mfa,
    canAccessHomelab: identity.canAccessHomelab,
    sessionVersion: getSessionVersion(identity.email),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(identity.sub)
    .setIssuedAt()
    .setIssuer('infrabinder')
    .setAudience('infrabinder-app')
    .setJti(jti)
    .setExpirationTime(`${config.session.ttlSeconds}s`)
    .sign(secretKey)
  registerSession(jti, identity.email, expiresAt)
  return token
}

export async function verifySession(token: string | undefined): Promise<Identity | null> {
  if (!token) return null
  let payload: JWTPayload
  try {
    ({ payload } = await jwtVerify(token, secretKey, { issuer: 'infrabinder', audience: 'infrabinder-app' }))
  } catch {
    return null
  }
  // A failing database must surface as an error, not as "signed out".
  const email = canonicalAccountEmail(String(payload.email ?? ''))
  const provider = payload.provider
  if (provider !== 'local' && provider !== 'entra' && provider !== 'entra-demo') return null
  if (!payload.jti || isSessionRevoked(payload.jti) || Number(payload.sessionVersion ?? 0) !== getSessionVersion(email) || !validateAndTouchSession(payload.jti, config.session.idleTimeoutSeconds)) return null
  return {
    sub: String(payload.sub),
    email,
    name: String(payload.name ?? ''),
    jobTitle: String(payload.jobTitle ?? ''),
    provider,
    tenantId: payload.tenantId ? String(payload.tenantId) : undefined,
    mfa: Boolean(payload.mfa),
    // Re-derive entitlement from current config rather than trusting the token
    // alone, so allowlist changes take effect immediately.
    canAccessHomelab: providerCanAccessHomelab(provider, email),
    sessionId: payload.jti,
    sessionExpiresAt: payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined,
  }
}
