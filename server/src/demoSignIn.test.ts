import request from 'supertest'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { ADMIN, openGateway, ORIGIN, type Gateway } from './testing/gateway.ts'

let gateway: Gateway

beforeEach(async () => { gateway = await openGateway() }, 60_000)
afterEach(() => gateway.close())

const signIn = (body: Record<string, unknown>) => request(gateway.app).post('/api/auth/entra').set('Origin', ORIGIN).send(body)

it('refuses simulated Entra accounts with one and the same answer', async () => {
  const refusals = []
  for (const body of [{ email: 'nobody@example.com' }, { email: 'not an address' }, { email: '' }, {}, { email: 'x'.repeat(300) }]) {
    const response = await signIn(body)
    refusals.push([response.status, response.body])
  }
  expect(refusals).toEqual(Array(5).fill([403, { error: 'This account does not have access to this InfraBinder environment', code: 'ACCOUNT_NOT_ALLOWED' }]))
})

it('stops searching for allowed addresses after five refusals without counting successes', async () => {
  for (let attempt = 0; attempt < 3; attempt += 1) await signIn({ email: ADMIN }).expect(200)
  for (let attempt = 0; attempt < 5; attempt += 1) await signIn({ email: `guess-${attempt}@example.com` }).expect(403)
  const blocked = await signIn({ email: ADMIN }).expect(429)
  expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)
})
