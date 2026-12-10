import type { Request, Response } from 'express'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rateLimit, rateLimitBucketCountForTests, resetRateLimitStateForTests } from './security.ts'

afterEach(() => {
  resetRateLimitStateForTests()
  vi.restoreAllMocks()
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
