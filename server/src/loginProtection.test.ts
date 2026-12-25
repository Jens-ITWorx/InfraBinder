import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ADMIN, openGateway, ORIGIN, PASSWORD, type Gateway } from './testing/gateway.ts'

let gateway: Gateway

const OWNER_ADDRESS = '198.51.100.7'
const attacker = (index: number) => `203.0.113.${index + 1}`

async function attack(email: string, attempts: number) {
  const results = []
  for (let index = 0; index < attempts; index += 1) {
    const response = await request(gateway.app).post('/api/auth/login').set('Origin', ORIGIN)
      .set('X-Forwarded-For', attacker(index)).send({ email, password: 'wrong-password' })
    results.push({ status: response.status, body: { ...response.body, requestId: undefined, retryAfter: undefined } })
  }
  return results
}

beforeEach(async () => { gateway = await openGateway({ TRUST_PROXY_HOPS: '1' }) }, 60_000)
afterEach(() => gateway.close())

describe('local sign-in under attack', () => {
  it('keeps the owner signed-in address working during a distributed attack', async () => {
    await gateway.login(PASSWORD, OWNER_ADDRESS).expect(200)
    const statuses = (await attack(ADMIN, 60)).map(({ status }) => status)
    expect(statuses.slice(0, 50)).toEqual(Array(50).fill(401))
    expect(statuses.slice(50)).toEqual(Array(10).fill(429))
    await gateway.login(PASSWORD, OWNER_ADDRESS).expect(200)
  }, 60_000)

  it('does not lock out an unknown address after a handful of attempts elsewhere', async () => {
    await attack(ADMIN, 7)
    await gateway.login(PASSWORD, OWNER_ADDRESS).expect(200)
  }, 30_000)

  it('still stops guessing from one address, including the owner address', async () => {
    await gateway.login(PASSWORD, OWNER_ADDRESS).expect(200)
    for (let attempt = 0; attempt < 5; attempt += 1) await gateway.login('wrong-password', OWNER_ADDRESS).expect(401)
    const blocked = await gateway.login(PASSWORD, OWNER_ADDRESS).expect(429)
    expect(blocked.body.code).toBe('RATE_LIMITED')
  }, 30_000)

  it('answers unknown accounts exactly like the existing one', async () => {
    const existing = await attack(ADMIN, 55)
    const { resetRateLimitStateForTests } = await import('./security.ts')
    resetRateLimitStateForTests()
    expect(await attack('nobody@example.com', 55)).toEqual(existing)
  }, 60_000)

  it('remembers a bounded number of addresses, as hashes', async () => {
    for (let index = 0; index < 25; index += 1) await gateway.login(PASSWORD, attacker(index)).expect(200)
    const { db } = await import('./data/database.ts')
    const rows = db().prepare('SELECT address_hash FROM known_login_addresses').all() as { address_hash: string }[]
    expect(rows).toHaveLength(20)
    expect(rows.every((row) => /^[a-f0-9]{20}$/.test(row.address_hash))).toBe(true)
  }, 60_000)
})

describe('visitor address behind the reverse proxy', () => {
  /** Statuses of six wrong passwords; only the sixth from one and the same visitor is refused with 429. */
  const guesses = async (headers: (index: number) => Record<string, string>) => {
    const statuses = []
    for (let index = 0; index < 6; index += 1) {
      const response = await request(gateway.app).post('/api/auth/login').set({ Origin: ORIGIN, ...headers(index) }).send({ email: ADMIN, password: 'wrong-password' })
      statuses.push(response.status)
    }
    return statuses
  }
  const separate = Array(6).fill(401)
  const oneVisitor = [...Array(5).fill(401), 429]

  it('tells visitors apart by the single address Nginx passes on', async () => {
    expect(await guesses((index) => ({ 'X-Forwarded-For': attacker(index), 'X-Real-IP': attacker(index) }))).toEqual(separate)
  }, 30_000)

  it('ignores addresses a visitor adds in front of the one from the proxy', async () => {
    expect(await guesses((index) => ({ 'X-Forwarded-For': `${attacker(index)}, ${OWNER_ADDRESS}` }))).toEqual(oneVisitor)
  }, 30_000)

  it('never trusts X-Real-IP or Forwarded', async () => {
    expect(await guesses((index) => ({ 'X-Real-IP': attacker(index), Forwarded: `for=${attacker(index)}` }))).toEqual(oneVisitor)
  }, 30_000)

  it('ignores forwarding headers when no proxy is configured', async () => {
    gateway.close()
    gateway = await openGateway({ TRUST_PROXY_HOPS: '0' })
    expect(await guesses((index) => ({ 'X-Forwarded-For': attacker(index) }))).toEqual(oneVisitor)
  }, 30_000)

  it('treats one IPv6 network as one visitor', async () => {
    expect(await guesses((index) => ({ 'X-Forwarded-For': `2001:db8:1:2:${index + 1}::${index + 1}` }))).toEqual(oneVisitor)
  }, 30_000)
})
