import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose'
import { config } from '../config.ts'

export type EntraClaims = {
  email: string
  name: string
  tenantId: string
  oid: string
  mfa: boolean
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null

function getJwks() {
  if (!config.entra.configured) throw new Error('Entra ID is not configured on this server')
  if (!jwks) jwks = createRemoteJWKSet(new URL(config.entra.jwksUri))
  return jwks
}

function extractEmail(payload: JWTPayload): string {
  const candidate =
    (payload.preferred_username as string | undefined) ??
    (payload.email as string | undefined) ??
    (payload.upn as string | undefined) ??
    ''
  return candidate.toLowerCase()
}

/**
 * Verifies a Microsoft Entra ID token: cryptographic signature against the
 * tenant JWKS, expected issuer, audience (our app registration client id) and
 * that the token was issued by the configured tenant (`tid`). This is the real,
 * server-side enforcement that binds Entra sign-in to a specific environment.
 */
export async function verifyEntraToken(idToken: string): Promise<EntraClaims> {
  const { payload } = await jwtVerify(idToken, getJwks(), {
    issuer: config.entra.issuer,
    audience: config.entra.clientId,
  })

  const tid = String(payload.tid ?? '')
  if (config.entra.tenantId && tid !== config.entra.tenantId) {
    throw new Error('Token was issued by an unexpected tenant')
  }

  const email = extractEmail(payload)
  if (!email) throw new Error('Token does not contain an email/username claim')

  return {
    email,
    name: String(payload.name ?? email),
    tenantId: tid,
    oid: String(payload.oid ?? payload.sub ?? email),
    mfa: Array.isArray(payload.amr) && payload.amr.includes('mfa'),
  }
}
