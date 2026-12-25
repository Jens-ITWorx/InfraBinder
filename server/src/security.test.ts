import { rmSync } from 'node:fs'
import type { Request, Response } from 'express'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { closeStore } from './data/database.ts'
import { clientAddress, rateLimit, rateLimitBucketCountForTests, resetRateLimitStateForTests } from './security.ts'

// A triggered limit records a security event. Without its own directory that
// would end up in ./data, the database of the developer running the tests.
const stateDir = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  return process.env.STATE_DIR = mkdtempSync(join(tmpdir(), 'infrabinder-security-'))
})

afterEach(() => {
  resetRateLimitStateForTests()
  vi.restoreAllMocks()
})

afterAll(() => {
  closeStore()
  rmSync(stateDir, { recursive: true, force: true })
})

describe('rate limit state lifecycle', () => {
  it('keeps attacker-controlled account buckets bounded', () => {
    const middleware = rateLimit({
      namespace: 'bounded-test',
      windowMs: 60_000,
      maxAttempts: 1_000_000,
      lockMs: 30_000,
      account: (req) => String(req.body?.email ?? ''),
    })

    for (let index = 0; index < 1_050; index += 1) {
      middleware(requestFor(`account-${index}@example.test`), responseStub(), vi.fn())
    }

    expect(rateLimitBucketCountForTests()).toBeLessThanOrEqual(200)
  })

  it('sweeps expired buckets before accepting new keys', () => {
    let now = 1_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const middleware = rateLimit({
      namespace: 'expiry-test',
      windowMs: 1_000,
      maxAttempts: 5,
      lockMs: 1_000,
      account: (req) => String(req.body?.email ?? ''),
    })
    middleware(requestFor('first@example.test'), responseStub(), vi.fn())
    expect(rateLimitBucketCountForTests()).toBe(1)

    now = 62_000
    middleware(requestFor('second@example.test'), responseStub(), vi.fn())
    expect(rateLimitBucketCountForTests()).toBe(1)
  })

  it('does not share saturation locks between rate-limit namespaces', () => {
    const first = rateLimit({ namespace: 'first', windowMs: 60_000, maxAttempts: 1_000_000, lockMs: 30_000, account: (req) => String(req.body?.email ?? '') })
    for (let index = 0; index < 200; index += 1) {
      first(requestFor(`account-${index}@example.test`), responseStub(), vi.fn())
    }

    const unrelated = rateLimit({ namespace: 'unrelated', windowMs: 60_000, maxAttempts: 5, lockMs: 30_000 })
    const response = responseStub()
    const next = vi.fn()
    unrelated(requestFor('new@example.test'), response, next)

    expect(next).toHaveBeenCalledOnce()
    expect(response.status).not.toHaveBeenCalledWith(429)
    expect(rateLimitBucketCountForTests()).toBeLessThanOrEqual(201)
  })

  it('keys account-aware credential limits independently of source IP', () => {
    const middleware = rateLimit({ namespace: 'account-limit', windowMs: 60_000, maxAttempts: 2, lockMs: 30_000, account: (req) => String(req.body?.email ?? '') })
    const finalResponse = responseStub()
    for (let index = 0; index < 3; index += 1) {
      const req = requestFor('target@example.test', `198.51.100.${index + 1}`)
      middleware(req, index === 2 ? finalResponse : responseStub(), vi.fn())
    }
    expect(finalResponse.status).toHaveBeenCalledWith(429)
  })

  it('limits per account and address when asked, so one address cannot block another', () => {
    const middleware = rateLimit({ namespace: 'pair-limit', windowMs: 60_000, maxAttempts: 2, lockMs: 30_000, account: (req) => String(req.body?.email ?? ''), perAddress: true })
    for (let index = 0; index < 3; index += 1) middleware(requestFor('target@example.test', '203.0.113.1'), responseStub(), vi.fn())
    const next = vi.fn()
    middleware(requestFor('target@example.test', '198.51.100.7'), responseStub(), next)
    expect(next).toHaveBeenCalledOnce()
  })

  it('lets one attempt through after the time Retry-After promised, then waits longer', () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const middleware = rateLimit({ namespace: 'retry-limit', windowMs: 900_000, maxAttempts: 2, lockMs: 30_000 })
    const attempt = () => {
      const response = responseStub()
      const next = vi.fn()
      middleware(requestFor('x'), response, next)
      return { allowed: next.mock.calls.length === 1, retryAfter: vi.mocked(response.setHeader).mock.calls.at(-1)?.[1] }
    }
    expect([attempt().allowed, attempt().allowed]).toEqual([true, true])
    expect(attempt()).toEqual({ allowed: false, retryAfter: '30' })
    now += 30_000
    expect(attempt().allowed).toBe(true)
    expect(attempt()).toEqual({ allowed: false, retryAfter: '60' })
    now += 60_000
    expect(attempt().allowed).toBe(true)
  })

  it('accepts new visitors when full without forgetting the account under attack', () => {
    const middleware = rateLimit({ namespace: 'flood-test', windowMs: 60_000, maxAttempts: 3, lockMs: 30_000, account: (req) => String(req.body?.email ?? '') })
    for (let index = 0; index < 3; index += 1) middleware(requestFor('target@example.test'), responseStub(), vi.fn())
    for (let index = 0; index < 500; index += 1) {
      const next = vi.fn()
      middleware(requestFor(`throwaway-${index}@example.test`), responseStub(), next)
      expect(next).toHaveBeenCalledOnce()
    }
    const response = responseStub()
    middleware(requestFor('target@example.test'), response, vi.fn())
    expect(response.status).toHaveBeenCalledWith(429)
  })
})

describe('client address', () => {
  it('normalizes IPv4-mapped addresses and groups IPv6 by network', () => {
    const address = (ip: string) => clientAddress(requestFor('x', ip))
    expect(address('::ffff:198.51.100.7')).toBe('198.51.100.7')
    expect(address('198.51.100.7')).toBe('198.51.100.7')
    expect(address('2001:0db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64')
    expect(address('2001:db8:1:2::ffff')).toBe('2001:db8:1:2::/64')
    expect(address('2001:db8:1:3::1')).not.toBe(address('2001:db8:1:2::1'))
    expect(address('fe80::1%eth0')).toBe('fe80:0:0:0::/64')
    expect(address('::1')).toBe('0:0:0:0::/64')
  })
})

function requestFor(email: string, ip = '127.0.0.1'): Request {
  return {
    body: { email },
    ip,
    socket: { remoteAddress: ip },
  } as unknown as Request
}

function responseStub(): Response {
  return {
    statusCode: 200,
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
  } as unknown as Response
}
