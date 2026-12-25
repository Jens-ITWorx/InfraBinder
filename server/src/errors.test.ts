import { DatabaseSync } from 'node:sqlite'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, openGateway, ORIGIN, PASSWORD, type Gateway } from './testing/gateway.ts'

let gateway: Gateway

beforeEach(async () => { gateway = await openGateway() }, 60_000)
afterEach(() => {
  vi.restoreAllMocks()
  gateway.close()
})

const breakSessions = () => gateway.sql('DROP TABLE active_sessions')

function expectInternalError(response: request.Response) {
  expect(response.status).toBe(500)
  expect(response.body).toEqual({ error: 'An internal error occurred', code: 'INTERNAL_ERROR', requestId: response.headers['x-request-id'] })
}

describe('gateway database failures', () => {
  it('answers a login with 500 while another process holds the write lock', async () => {
    const locker = new DatabaseSync(gateway.databasePath)
    locker.exec('BEGIN IMMEDIATE')
    try { expectInternalError(await gateway.login()) }
    finally {
      locker.exec('ROLLBACK')
      locker.close()
    }
    await gateway.login().expect(200)
  }, 30_000)

  it('answers a simulated Entra login with 500 instead of blaming the token', async () => {
    breakSessions()
    expectInternalError(await request(gateway.app).post('/api/auth/entra').set('Origin', ORIGIN).send({ email: ADMIN }))
  }, 10_000)

  it('answers a password change with 500', async () => {
    const owner = await gateway.signedIn(ADMIN)
    gateway.sql("CREATE TRIGGER refuse_password BEFORE UPDATE OF password_hash ON profiles BEGIN SELECT RAISE(ABORT, 'disk failure'); END")
    expectInternalError(await owner.post('/api/profile/password').send({ currentPassword: PASSWORD, newPassword: 'ReplacementPassword!456' }))
  }, 10_000)

  it('does not report a signed-in visitor as signed out when the session store fails', async () => {
    const owner = await gateway.signedIn(ADMIN)
    breakSessions()
    expectInternalError(await owner.get('/api/auth/session'))
  }, 10_000)

  it('answers an API key request with 500', async () => {
    gateway.sql('DROP TABLE api_keys')
    expectInternalError(await request(gateway.app).get('/api/profile').set('Authorization', 'Bearer ib_live_test'))
  }, 10_000)

  it('does not count its own failures as wrong passwords', async () => {
    breakSessions()
    for (let attempt = 0; attempt < 8; attempt += 1) expect((await gateway.login()).status).toBe(500)
  }, 20_000)
})

describe('invalid requests', () => {
  it('answers malformed JSON with 400 and keeps the body out of the log', async () => {
    const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true)
    const response = await request(gateway.app).post('/api/auth/login').set('Origin', ORIGIN)
      .set('Content-Type', 'application/json').send('{"password":"hunter2-secret",')
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ error: 'The request body is not valid JSON', code: 'INVALID_JSON', requestId: response.headers['x-request-id'] })
    expect(log.mock.calls.flat().join('')).not.toContain('hunter2')
  })

  it('answers malformed URL encoding with 400', async () => {
    const owner = await gateway.signedIn(ADMIN)
    const response = await owner.get('/api/sync/workspaces/%E0%A4%A')
    expect(response.status).toBe(400)
    expect(response.body.code).toBe('BAD_REQUEST')
  })

  it('answers an oversized body with 413', async () => {
    const response = await request(gateway.app).post('/api/auth/login').set('Origin', ORIGIN).send({ email: 'x'.repeat(2_200_000) })
    expect(response.status).toBe(413)
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE')
  })
})

describe('request log', () => {
  it('contains the full path without the query string or email addresses', async () => {
    const log = vi.spyOn(process.stdout, 'write').mockReturnValue(true)
    await request(gateway.app).get('/api/profile/security-events?limit=5&note=private')
    await request(gateway.app).get('/api/sync/organizations/org-1/members/person%40example.com')
    const paths = log.mock.calls.map(([line]) => JSON.parse(String(line)) as { event: string; path: string }).filter((entry) => entry.event === 'http.request').map((entry) => entry.path)
    expect(paths).toEqual(['/api/profile/security-events', '/api/sync/organizations/org-1/members/:email'])
  })
})
