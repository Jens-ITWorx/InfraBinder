import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

let stateDir: string
let app: Awaited<ReturnType<typeof import('./app.ts')['createApp']>>

beforeAll(async () => {
  stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-app-'))
  process.env.STATE_DIR = stateDir
  process.env.NODE_ENV = 'test'
  process.env.CORS_ORIGIN = 'http://localhost:5173'
  process.env.LOCAL_ADMIN_PASSWORD_HASH = bcrypt.hashSync('InitialPassword!123', 4)
  process.env.HOMELAB_DATASET_PATH = join(stateDir, 'homelab-data.json')
  writeFileSync(process.env.HOMELAB_DATASET_PATH, JSON.stringify({ workspaces: [{ id: 'ws-homelab' }] }))
  vi.resetModules()
  app = (await import('./app.ts')).createApp()
}, 120_000)

afterAll(async () => {
  const store = await import('./data/store.ts')
  store.closeStoreForTests()
  rmSync(stateDir, { recursive: true, force: true })
})

// Supply an already-verified Entra identity at the session boundary. The suite
// exercises the gateway and SQLite without requiring a live Microsoft tenant.
async function entraOwner() {
  const { buildIdentity, signSession } = await import('./auth/session.ts')
  const { config } = await import('./config.ts')
  const identity = buildIdentity({ sub: 'entra:test-owner', email: 'admin@example.com', name: 'Test owner', provider: 'entra' })
  return request.agent(app).set('Cookie', `${config.session.cookieName}=${await signSession(identity)}`)
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

describe('gateway security contract', () => {
  it('keeps the public demo enabled without exposing the local administrator email', async () => {
    const response = await request(app).get('/api/auth/config').expect(200)
    expect(response.body).toMatchObject({ allowDemoEntra: true, localAuthEnabled: true })
    expect(response.body).not.toHaveProperty('localAdminEmail')
  })

  it('exposes distinct liveness and readiness endpoints without secrets', async () => {
    const health = await request(app).get('/api/health').expect(200)
    expect(health.body).toEqual({ status: 'ok' })
    expect(health.headers['cache-control']).toBe('no-store')
    expect(JSON.stringify(health.body)).not.toContain('secret')
    const ready = await request(app).get('/api/ready').expect(200)
    expect(ready.body).toMatchObject({ status: 'ready', storage: { driver: 'sqlite', schemaVersion: 6 } })
    expect(ready.body.storage).not.toHaveProperty('path')
    expect(ready.headers['cache-control']).toBe('no-store')
  })

  it('rejects untrusted origins on state-changing requests', async () => {
    await request(app).post('/api/auth/login').set('Origin', 'https://attacker.example').send({ email: 'x@example.com', password: 'invalid-password' }).expect(403)
    await request(app).post('/api/auth/login')
      .set('Origin', 'https://attacker.example')
      .set('Authorization', 'Bearer invalid')
      .send({ email: 'x@example.com', password: 'invalid-password' })
      .expect(403)
    await request(app).post('/api/auth/login')
      .set('Referer', 'not a valid URL')
      .send({ email: 'x@example.com', password: 'invalid-password' })
      .expect(401)
  })

  it('rate limits repeated credential attempts and returns Retry-After', async () => {
    let response
    for (let attempt = 0; attempt < 7; attempt += 1) {
      response = await request(app).post('/api/auth/login').set('Origin', 'http://localhost:5173').send({ email: 'unknown@example.com', password: 'invalid-password' })
    }
    expect(response!.status).toBe(429)
    expect(Number(response!.headers['retry-after'])).toBeGreaterThan(0)
    expect(response!.body.code).toBe('RATE_LIMITED')
  })

  it('does not count successful local sign-ins as failed credential attempts', async () => {
    const origin = { Origin: 'http://localhost:5173' }
    for (let attempt = 0; attempt < 7; attempt += 1) {
      await request(app).post('/api/auth/login').set(origin)
        .send({ email: 'admin@example.com', password: 'InitialPassword!123' })
        .expect(200)
    }
    await request(app).post('/api/auth/login').set(origin)
      .send({ email: 'admin@example.com', password: 'wrong-password' })
      .expect(401)
  })

  it('rate limits rotating local-login account identifiers by client address', async () => {
    let response
    for (let attempt = 0; attempt < 32; attempt += 1) {
      response = await request(app).post('/api/auth/login').set('Origin', 'http://localhost:5173')
        .send({ email: `rotating-${attempt}@example.com`, password: 'invalid-password' })
    }
    expect(response!.status).toBe(429)
    expect(response!.body.code).toBe('RATE_LIMITED')
    const security = await import('./security.ts')
    security.resetRateLimitStateForTests()
  })

  it('keeps simulated Entra identities outside the protected Homelab boundary', async () => {
    const origin = { Origin: 'http://localhost:5173' }
    const owner = await entraOwner()
    const ownerKey = await owner.post('/api/profile/api-keys').set(origin)
      .send({ label: 'Owner-only key', scopes: ['homelab:read'], workspaceIds: ['ws-homelab'] })
      .expect(201)
    const demo = request.agent(app)
    const login = await demo.post('/api/auth/entra').set(origin)
      .send({ email: 'admin@example.com', name: 'Public demo' })
      .expect(200)
    expect(login.body.identity).toMatchObject({ provider: 'entra-demo', canAccessHomelab: false })
    expect(login.body.identity.email).toMatch(/^demo-[a-f0-9]{16}@infrabinder\.invalid$/)
    await demo.get('/api/homelab/data').expect(403)
    await demo.post('/api/profile/api-keys').set(origin)
      .send({ label: 'Forbidden demo key', scopes: ['homelab:read'], workspaceIds: ['ws-homelab'] })
      .expect(400)
    await demo.post(`/api/profile/api-keys/${ownerKey.body.key.id}/rotate`).set(origin).expect(404)
    await demo.get('/api/auth/session').expect(200).expect(({ body }) => {
      expect(body.identity).toMatchObject({ provider: 'entra-demo', canAccessHomelab: false })
    })
    await owner.delete(`/api/profile/api-keys/${ownerKey.body.key.id}`).set(origin).expect(200)
  })

  it('bounds simulated Entra identity fields before creating a session cookie', async () => {
    await request(app).post('/api/auth/entra').set('Origin', 'http://localhost:5173')
      .send({ email: 'admin@example.com', name: 'x'.repeat(101) })
      .expect(400)
  })

  it('quiesces writes while a deployment candidate is being validated', async () => {
    const marker = join(stateDir, '.deployment-read-only')
    writeFileSync(marker, 'test')
    try {
      const response = await request(app).post('/api/auth/login').set('Origin', 'http://localhost:5173')
        .send({ email: 'admin@example.com', password: 'InitialPassword!123' })
        .expect(503)
      expect(response.body.code).toBe('DEPLOYMENT_READ_ONLY')
      await request(app).get('/api/auth/session').expect(503)
      await request(app).get('/api/ready').expect(200)
      await request(app).get('/api/auth/config').expect(200)
      expect(response.headers['cache-control']).toBe('no-store')
      await request(app).get('/api/health').expect(200)
    } finally {
      rmSync(marker, { force: true })
    }
  })

  it('returns a stable error contract for unknown API routes', async () => {
    const response = await request(app).get('/api/not-a-route').expect(404, { error: 'API endpoint not found', code: 'NOT_FOUND' })
    expect(response.headers['cache-control']).toBe('no-store')
  })

  it('accepts the documented encrypted sync envelope and rejects larger payloads explicitly', async () => {
    const origin = { Origin: 'http://localhost:5173' }
    const owner = request.agent(app)
    await owner.post('/api/auth/login').set(origin).send({ email: 'admin@example.com', password: 'InitialPassword!123' }).expect(200)
    const payload = { name: 'Large encrypted workspace', encryptedPayload: 'x'.repeat(1_750_000), checksum: sha256('x'.repeat(1_750_000)), baseVersion: 0 }
    await owner.put('/api/sync/workspaces/ws-large-envelope').set(origin).send(payload).expect(201)
    await owner.put('/api/sync/workspaces/ws-too-large-envelope').set(origin).send({ ...payload, encryptedPayload: 'x'.repeat(1_750_001) })
      .expect(400, { error: 'Encrypted workspace payload is invalid or too large', code: 'INVALID_PAYLOAD' })
    await owner.put('/api/sync/workspaces/ws-parser-limit').set(origin).send({ ...payload, encryptedPayload: 'x'.repeat(2_100_000) })
      .expect(413)
  }, 15_000)

  it('synchronizes encrypted workspaces with optimistic conflict protection', async () => {
    const origin = { Origin: 'http://localhost:5173' }
    const owner = request.agent(app)
    await owner.post('/api/auth/login').set(origin).send({ email: 'admin@example.com', password: 'InitialPassword!123' }).expect(200)
    const payload = { name: 'ACME Logistics', encryptedPayload: 'encrypted-envelope-v1', checksum: sha256('encrypted-envelope-v1'), baseVersion: 0 }
    const created = await owner.put('/api/sync/workspaces/ws-acme').set(origin).send(payload).expect(201)
    expect(created.body.workspace).toMatchObject({ id: 'ws-acme', version: 1, role: 'owner' })
    await owner.put('/api/sync/workspaces/ws-acme').set(origin).send({ ...payload, encryptedPayload: 'stale-envelope', checksum: sha256('stale-envelope') }).expect(409)
    await owner.put('/api/sync/workspaces/ws-acme').set(origin).send({ ...payload, encryptedPayload: 'encrypted-envelope-v2', checksum: sha256('encrypted-envelope-v2'), baseVersion: 1 }).expect(200)
    const fetched = await owner.get('/api/sync/workspaces/ws-acme').expect(200)
    expect(fetched.body.workspace).toMatchObject({ version: 2, encryptedPayload: 'encrypted-envelope-v2' })
    const events = await owner.get('/api/sync/workspaces/ws-acme/events').expect(200)
    expect(events.body.events).toHaveLength(2)
  })

  it('completes login, scoped API key, rotation, password change and session revocation flows', async () => {
    const origin = { Origin: 'http://localhost:5173' }
    const primary = request.agent(app)
    const secondary = request.agent(app)
    const credentials = { email: 'admin@example.com', password: 'InitialPassword!123' }
    await primary.post('/api/auth/login').set(origin).send(credentials).expect(200)
    await secondary.post('/api/auth/login').set(origin).send(credentials).expect(200)

    await primary.get('/api/homelab/data').expect(403)
    const profileKey = await primary.post('/api/profile/api-keys').set(origin).send({ label: 'Directory' }).expect(201)
    const summary = await request(app).get('/api/profile').set('Authorization', `Bearer ${profileKey.body.secret}`).expect(200)
    expect(summary.body.email).toBe(credentials.email)
    expect(summary.body).not.toHaveProperty('apiKeys')
    await primary.get('/api/sync/workspaces/ws-homelab').expect(403)
    const protectedKey = { label: 'Integration key', scopes: ['homelab:read'], workspaceIds: ['ws-homelab'] }
    await primary.post('/api/profile/api-keys').set(origin).send(protectedKey).expect(400)
    const owner = await entraOwner()
    const created = await owner.post('/api/profile/api-keys').set(origin).send(protectedKey).expect(201)
    const oldSecret = created.body.secret as string
    await request(app).get('/api/homelab/data').set('Authorization', `Bearer ${oldSecret}`).expect(200)

    await primary.post(`/api/profile/api-keys/${created.body.key.id}/rotate`).set(origin).expect(404)
    const rotated = await owner.post(`/api/profile/api-keys/${created.body.key.id}/rotate`).set(origin).expect(200)
    await request(app).get('/api/homelab/data').set('Authorization', `Bearer ${oldSecret}`).expect(401)
    await request(app).get('/api/homelab/data').set('Authorization', `Bearer ${rotated.body.secret}`).expect(200)
    await primary.delete(`/api/profile/api-keys/${rotated.body.key.id}`).set(origin).expect(200)
    await request(app).get('/api/homelab/data').set('Authorization', `Bearer ${rotated.body.secret}`).expect(401)

    await primary.post('/api/profile/password').set(origin).send({ currentPassword: credentials.password, newPassword: 'ReplacementPassword!456' }).expect(200)
    expect((await primary.get('/api/auth/session')).body.authenticated).toBe(true)
    expect((await secondary.get('/api/auth/session')).body.authenticated).toBe(false)
    await primary.post('/api/auth/logout-all').set(origin).expect(200)
    expect((await primary.get('/api/auth/session')).body.authenticated).toBe(false)
  }, 20_000)

  it('fails closed when the private Homelab dataset is unavailable', async () => {
    const owner = await entraOwner()
    rmSync(process.env.HOMELAB_DATASET_PATH!)
    try {
      const response = await owner.get('/api/homelab/data').expect(503)
      expect(response.body.code).toBe('HOMELAB_DATA_UNAVAILABLE')
    } finally {
      writeFileSync(process.env.HOMELAB_DATASET_PATH!, JSON.stringify({ workspaces: [{ id: 'ws-homelab' }] }))
    }
  })

  it('does not let successful simulated Entra sign-ins reset the public limiter', async () => {
    const origin = { Origin: 'http://localhost:5173' }
    let response
    for (let attempt = 0; attempt < 11; attempt += 1) {
      response = await request(app).post('/api/auth/entra').set(origin)
        .send({ email: 'admin@example.com', name: 'Rate-limited public demo' })
    }
    expect(response!.status).toBe(429)
    expect(response!.body.code).toBe('RATE_LIMITED')
    const security = await import('./security.ts')
    security.resetRateLimitStateForTests()
  })
})
