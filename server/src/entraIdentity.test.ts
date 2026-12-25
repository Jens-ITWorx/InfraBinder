import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, openGateway, ORIGIN, type Gateway } from './testing/gateway.ts'

const TENANT = '11111111-1111-4111-8111-111111111111'
const CLIENT = '22222222-2222-4222-8222-222222222222'
const keys = await generateKeyPair('RS256', { extractable: true })
const publicKey = { ...await exportJWK(keys.publicKey), kid: 'test-key', alg: 'RS256' }

// Only the download of Microsoft's public keys is replaced; tokens are really signed and verified.
vi.mock('jose', async (importOriginal) => {
  const jose = await importOriginal<typeof import('jose')>()
  return { ...jose, createRemoteJWKSet: () => jose.createLocalJWKSet({ keys: [publicKey] }) }
})

let gateway: Gateway

async function start(env: Record<string, string> = {}) {
  gateway = await openGateway({ ENTRA_TENANT_ID: TENANT, ENTRA_CLIENT_ID: CLIENT, HOMELAB_ALLOWED_EMAILS: ADMIN, ENTRA_ALLOWED_EMAILS: `${ADMIN},anna@example.com,renamed@example.com`, ...env })
}

beforeEach(() => start(), 60_000)
afterEach(() => gateway.close())

async function signIn(claims: Record<string, unknown>) {
  const idToken = await new SignJWT({ tid: TENANT, name: 'Test user', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' }).setIssuedAt().setExpirationTime('5m')
    .setIssuer(`https://login.microsoftonline.com/${TENANT}/v2.0`).setAudience(CLIENT).sign(keys.privateKey)
  return request(gateway.app).post('/api/auth/entra').set('Origin', ORIGIN).send({ idToken })
}

describe('Entra identity binding', () => {
  it('keeps the account of a user whose address changed', async () => {
    expect((await signIn({ oid: 'anna', preferred_username: 'Anna@example.com' })).body.identity.email).toBe('anna@example.com')
    const renamed = await signIn({ oid: 'anna', preferred_username: 'renamed@example.com' })
    expect(renamed.status).toBe(200)
    expect(renamed.body.identity.email).toBe('anna@example.com')
  }, 20_000)

  it('refuses somebody else who received the address later', async () => {
    await signIn({ oid: 'owner', preferred_username: ADMIN })
    const response = await signIn({ oid: 'newcomer', preferred_username: ADMIN })
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('ENTRA_IDENTITY_MISMATCH')
    expect(response.headers['set-cookie']).toBeUndefined()
    expect(gateway.store.listSecurityEvents(ADMIN).map((event) => event.eventType)).toContain('entra.identity_mismatch')

    expect(gateway.store.unbindEntraIdentity(ADMIN)).toBe(1)
    expect((await signIn({ oid: 'newcomer', preferred_username: ADMIN })).body.identity).toMatchObject({ email: ADMIN, canAccessHomelab: true })
    expect((await signIn({ oid: 'owner', preferred_username: ADMIN })).status).toBe(403)
  }, 20_000)

  it('binds an existing profile at the first sign-in', async () => {
    gateway.store.getProfile('anna@example.com', 'Existing name', 'Existing title')
    const response = await signIn({ oid: 'anna', preferred_username: 'anna@example.com' })
    expect(response.body.profile).toMatchObject({ name: 'Existing name', jobTitle: 'Existing title' })
  }, 20_000)

  it('lets two addresses of the owner share the owner profile', async () => {
    gateway.close()
    await start({ OWNER_EMAIL_ALIASES: `${ADMIN},anna@example.com` })
    for (const claims of [{ oid: 'owner', preferred_username: ADMIN }, { oid: 'owner-alias', preferred_username: 'anna@example.com' }]) {
      expect((await signIn(claims)).body.identity.email).toBe(ADMIN)
    }
  }, 60_000)

  it('follows the allowlist when the operator replaces the old address', async () => {
    await signIn({ oid: 'anna', preferred_username: 'anna@example.com' })
    const { stateDir } = gateway
    gateway.close({ keepState: true })
    await start({ STATE_DIR: stateDir, ENTRA_ALLOWED_EMAILS: 'renamed@example.com' })
    expect((await signIn({ oid: 'anna', preferred_username: 'anna@example.com' })).status).toBe(403)
    expect((await signIn({ oid: 'anna', preferred_username: 'renamed@example.com' })).body.identity.email).toBe('renamed@example.com')
  }, 60_000)

  it('refuses accounts that are not allowed and tokens without a stable identifier', async () => {
    const refused = await signIn({ oid: 'stranger', preferred_username: 'stranger@example.com' })
    expect([refused.status, refused.body.code]).toEqual([403, 'ACCOUNT_NOT_ALLOWED'])
    const anonymous = await signIn({ preferred_username: ADMIN })
    expect([anonymous.status, anonymous.body.code]).toEqual([401, 'INVALID_TOKEN'])
    const otherTenant = await signIn({ oid: 'owner', tid: 'other', preferred_username: ADMIN })
    expect(otherTenant.status).toBe(401)
  }, 20_000)
})
