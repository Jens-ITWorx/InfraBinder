import { createHash, randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { config } from './config.ts'
import { recordSecurityEvent } from './data/store.ts'

type Bucket = { attempts: number[]; lockedUntil: number; expiresAt: number; lastSeenAt: number }
const buckets = new Map<string, Bucket>()
const MAX_RATE_LIMIT_BUCKETS_PER_NAMESPACE = 200
const RATE_LIMIT_SWEEP_INTERVAL_MS = 60_000
let nextBucketSweepAt = 0

function clientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown'
}

function privacyHash(value: string): string {
  return createHash('sha256').update(`${config.session.secret}:${value}`).digest('hex').slice(0, 20)
}

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const supplied = req.header('x-request-id')
  const requestId = supplied && /^[a-zA-Z0-9._-]{1,80}$/.test(supplied) ? supplied : randomUUID()
  req.requestId = requestId
  res.setHeader('X-Request-Id', requestId)
  next()
}

export function requireTrustedOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next()
  // Only a successfully authenticated API key may use the non-browser path.
  // Checking the raw header would let an invalid Bearer value bypass this
  // cookie-session CSRF control.
  if (req.apiAccess) return next()
  const origin = req.header('origin')
  const referer = req.header('referer')
  let refererOrigin = ''
  if (!origin && referer) {
    try { refererOrigin = new URL(referer).origin }
    catch { refererOrigin = '' }
  }
  const candidate = origin || refererOrigin
  const allowed = config.corsOrigins.includes(candidate)
  if (!candidate && !config.isProduction) return next()
  if (!allowed) {
    recordSecurityEvent('request.origin_rejected', req.identity?.email, {}, req.requestId, privacyHash(clientIp(req)))
    res.status(403).json({ error: 'Request origin is not permitted', code: 'ORIGIN_REJECTED', requestId: req.requestId })
    return
  }
  next()
}

function sweepExpiredBuckets(now: number): void {
  if (now < nextBucketSweepAt) return
  for (const [key, bucket] of buckets) {
    if (bucket.expiresAt <= now) buckets.delete(key)
  }
  nextBucketSweepAt = now + RATE_LIMIT_SWEEP_INTERVAL_MS
}

function namespaceBucketCount(namespace: string): number {
  const prefix = `${namespace}:`
  let count = 0
  for (const key of buckets.keys()) {
    if (key.startsWith(prefix)) count += 1
  }
  return count
}

function makeRoomForBucket(namespace: string, now: number): void {
  if (namespaceBucketCount(namespace) < MAX_RATE_LIMIT_BUCKETS_PER_NAMESPACE) return
  // A capacity-triggered sweep is deliberately independent of the periodic
  // sweep. Capacity and eviction are isolated per namespace, so one endpoint
  // cannot consume or lock another endpoint's limiter state.
  for (const [key, bucket] of buckets) {
    if (key.startsWith(`${namespace}:`) && bucket.expiresAt <= now) buckets.delete(key)
  }
}

export function rateLimit(options: { namespace: string; windowMs: number; maxAttempts: number; lockMs: number; account?: (req: Request) => string; resetOnSuccess?: boolean }): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    const now = Date.now()
    sweepExpiredBuckets(now)
    const ipKey = privacyHash(clientIp(req))
    const accountKey = privacyHash(options.account?.(req).trim().toLowerCase() || '-')
    // Where an account identifier is available, key on it so rotating source
    // addresses cannot bypass credential throttling. Other operations remain
    // keyed to the proxy-normalized client address.
    const key = options.account
      ? `${options.namespace}:account:${accountKey}`
      : `${options.namespace}:ip:${ipKey}`
    if (!buckets.has(key)) makeRoomForBucket(options.namespace, now)
    if (!buckets.has(key) && namespaceBucketCount(options.namespace) >= MAX_RATE_LIMIT_BUCKETS_PER_NAMESPACE) {
      res.setHeader('Retry-After', '60')
      res.status(429).json({ error: 'Too many requests. Try again later.', code: 'RATE_LIMITED', retryAfter: 60, requestId: req.requestId })
      return
    }
    const bucket = buckets.get(key) ?? { attempts: [], lockedUntil: 0, expiresAt: now + options.windowMs, lastSeenAt: now }
    bucket.attempts = bucket.attempts.filter((attempt) => now - attempt < options.windowMs)
    bucket.lastSeenAt = now
    bucket.expiresAt = Math.max(bucket.lockedUntil, now + options.windowMs)
    if (bucket.lockedUntil > now) {
      const retryAfter = Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000))
      res.setHeader('Retry-After', String(retryAfter))
      res.status(429).json({ error: 'Too many requests. Try again later.', code: 'RATE_LIMITED', retryAfter, requestId: req.requestId })
      return
    }
    bucket.attempts.push(now)
    if (bucket.attempts.length > options.maxAttempts) {
      const multiplier = Math.min(8, 2 ** (bucket.attempts.length - options.maxAttempts - 1))
      bucket.lockedUntil = now + options.lockMs * multiplier
      bucket.expiresAt = Math.max(bucket.expiresAt, bucket.lockedUntil)
      buckets.set(key, bucket)
      const retryAfter = Math.ceil((bucket.lockedUntil - now) / 1000)
      recordSecurityEvent('rate_limit.triggered', req.identity?.email, { namespace: options.namespace }, req.requestId, ipKey)
      res.setHeader('Retry-After', String(retryAfter))
      res.status(429).json({ error: 'Too many requests. Try again later.', code: 'RATE_LIMITED', retryAfter, requestId: req.requestId })
      return
    }
    buckets.set(key, bucket)
    if (options.resetOnSuccess) {
      res.on('finish', () => {
        if (res.statusCode < 400 && buckets.get(key) === bucket) buckets.delete(key)
      })
    }
    next()
  }
}

export function rateLimitBucketCountForTests(): number {
  return buckets.size
}

export function resetRateLimitStateForTests(): void {
  buckets.clear()
  nextBucketSweepAt = 0
}

export function structuredRequestLog(req: Request, res: Response, next: NextFunction): void {
  const startedAt = Date.now()
  res.on('finish', () => {
    const payload = {
      timestamp: new Date().toISOString(),
      level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      event: 'http.request',
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
    }
    process.stdout.write(`${JSON.stringify(payload)}\n`)
  })
  next()
}

declare global {
  namespace Express {
    interface Request { requestId?: string }
  }
}
