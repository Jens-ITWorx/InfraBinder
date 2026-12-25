import { createHash, randomUUID } from 'node:crypto'
import { isIPv6 } from 'node:net'
import type { NextFunction, Request, Response } from 'express'
import { config } from './config.ts'
import { recordSecurityEvent } from './data/store.ts'

type Bucket = { attempts: number[]; lockedUntil: number; strikes: number; expiresAt: number; lastSeenAt: number }
const buckets = new Map<string, Bucket>()
const MAX_RATE_LIMIT_BUCKETS_PER_NAMESPACE = 200
const RATE_LIMIT_SWEEP_INTERVAL_MS = 60_000
let nextBucketSweepAt = 0

/**
 * `req.ip` follows the `trust proxy` setting, so a forwarding header only counts
 * when a trusted proxy supplied it. One IPv6 subscriber controls a whole /64;
 * limiting single addresses there would not limit anything.
 */
export function clientAddress(req: Request): string {
  const address = (req.ip || req.socket.remoteAddress || 'unknown').replace(/^::ffff:(?=\d+\.)/i, '')
  if (!isIPv6(address)) return address
  const [head, tail] = address.split('%')[0].toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups = [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
  return `${groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':')}::/64`
}

function privacyHash(value: string): string {
  return createHash('sha256').update(`${config.session.secret}:${value}`).digest('hex').slice(0, 20)
}

export function clientAddressHash(req: Request): string {
  return privacyHash(clientAddress(req))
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
    recordSecurityEvent('request.origin_rejected', req.identity?.email, {}, req.requestId, clientAddressHash(req))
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

/**
 * Keeps memory bounded without ever refusing a new visitor. The bucket with the
 * fewest attempts goes first, so flooding a namespace with throwaway keys does
 * not erase the counter of an account that is under attack.
 */
function makeRoomForBucket(namespace: string, now: number): void {
  const weight = (bucket: Bucket) => bucket.expiresAt <= now ? -1 : bucket.attempts.length
  let count = 0
  let weakest: [string, Bucket] | undefined
  for (const entry of buckets) {
    if (!entry[0].startsWith(`${namespace}:`)) continue
    count += 1
    const difference = weakest ? weight(entry[1]) - weight(weakest[1]) : -1
    if (difference < 0 || (difference === 0 && entry[1].lastSeenAt < weakest![1].lastSeenAt)) weakest = entry
  }
  if (weakest && count >= MAX_RATE_LIMIT_BUCKETS_PER_NAMESPACE) buckets.delete(weakest[0])
}

export type RateLimitOptions = {
  namespace: string
  windowMs: number
  maxAttempts: number
  lockMs: number
  /** Counts per account instead of per address. */
  account?: (req: Request) => string
  /** With `account`: counts per combination of account and address. */
  perAddress?: boolean
  /** Requests that are neither counted nor limited by this limiter. */
  exempt?: (req: Request) => boolean
  /** A success clears all earlier attempts. */
  resetOnSuccess?: boolean
  /** A success gives back its own attempt and leaves earlier failures counted. */
  countFailuresOnly?: boolean
}

function bucketKey(options: RateLimitOptions, req: Request): string {
  const address = clientAddressHash(req)
  if (!options.account) return `${options.namespace}:ip:${address}`
  const account = privacyHash(options.account(req).trim().toLowerCase() || '-')
  return `${options.namespace}:account:${account}${options.perAddress ? `:${address}` : ''}`
}

export function rateLimit(options: RateLimitOptions): (req: Request, res: Response, next: NextFunction) => void {
  const lock = (bucket: Bucket, now: number) => {
    bucket.strikes += 1
    bucket.lockedUntil = now + options.lockMs * Math.min(8, 2 ** (bucket.strikes - 1))
    bucket.expiresAt = Math.max(bucket.expiresAt, bucket.lockedUntil)
  }
  const reject = (bucket: Bucket, now: number, req: Request, res: Response) => {
    const retryAfter = Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000))
    res.setHeader('Retry-After', String(retryAfter))
    res.status(429).json({ error: 'Too many requests. Try again later.', code: 'RATE_LIMITED', retryAfter, requestId: req.requestId })
  }

  return (req, res, next) => {
    if (options.exempt?.(req)) return next()
    const now = Date.now()
    sweepExpiredBuckets(now)
    const key = bucketKey(options, req)
    if (!buckets.has(key)) makeRoomForBucket(options.namespace, now)
    const bucket = buckets.get(key) ?? { attempts: [], lockedUntil: 0, strikes: 0, expiresAt: 0, lastSeenAt: now }
    buckets.set(key, bucket)
    bucket.attempts = bucket.attempts.filter((attempt) => now - attempt < options.windowMs)
    bucket.lastSeenAt = now
    bucket.expiresAt = Math.max(bucket.lockedUntil, now + options.windowMs)
    if (bucket.lockedUntil > now) return reject(bucket, now, req, res)

    const overLimit = bucket.attempts.length >= options.maxAttempts
    if (!overLimit) bucket.strikes = 0
    else if (bucket.strikes === 0) {
      lock(bucket, now)
      recordSecurityEvent('rate_limit.triggered', req.identity?.email, { namespace: options.namespace }, req.requestId, clientAddressHash(req))
      return reject(bucket, now, req, res)
    }
    bucket.attempts.push(now)
    // Once a lock has expired a single attempt goes through, as Retry-After
    // promised. The next one waits longer unless this one succeeds.
    if (overLimit) lock(bucket, now)
    res.on('finish', () => {
      if (buckets.get(key) !== bucket) return
      if (res.statusCode < 400 && options.resetOnSuccess) buckets.delete(key)
      // Failures of the gateway itself say nothing about the visitor.
      else if (res.statusCode >= 500 || (res.statusCode < 400 && options.countFailuresOnly)) {
        const index = bucket.attempts.indexOf(now)
        if (index >= 0) bucket.attempts.splice(index, 1)
      }
    })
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

/** The path as the browser requested it. Query strings and member addresses are personal data and stay out of the log. */
function loggedPath(req: Request): string {
  return req.originalUrl.split('?', 1)[0].replace(/[^/]+(?:@|%40)[^/]+/gi, ':email')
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
      path: loggedPath(req),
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
