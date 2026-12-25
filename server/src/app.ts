import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { config } from './config.ts'
import { applyEnvironmentPassword } from './auth/localAuth.ts'
import { attachIdentity } from './middleware.ts'
import { authRouter } from './routes/auth.ts'
import { homelabRouter } from './routes/homelab.ts'
import { profileRouter } from './routes/profile.ts'
import { syncRouter } from './routes/sync.ts'
import { requestContext, requireTrustedOrigin, structuredRequestLog } from './security.ts'
import { STATE_DIR } from './data/database.ts'
import { storageHealth } from './data/store.ts'

const publicProbePaths = new Set(['/health', '/ready', '/auth/config'])
const maintenanceMarker = resolve(STATE_DIR, '.deployment-read-only')

export function createApp() {
  applyEnvironmentPassword()
  const app = express()
  app.set('trust proxy', config.trustProxyHops || false)
  app.disable('x-powered-by')
  app.use(requestContext)
  app.use(structuredRequestLog)
  app.use(cors({ origin: config.corsOrigins, credentials: true }))
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })
  app.use('/api', (req, res, next) => {
    const publicProbe = (req.method === 'GET' || req.method === 'HEAD')
      && publicProbePaths.has(req.path)
    if (!publicProbe && existsSync(maintenanceMarker)) {
      res.setHeader('Retry-After', '30')
      res.status(503).json({ error: 'Deployment validation is in progress', code: 'DEPLOYMENT_READ_ONLY', requestId: req.requestId })
      return
    }
    next()
  })
  app.use(express.json({ limit: '2mb' }))
  app.use(cookieParser())
  app.use('/api', (req, res, next) => {
    if (publicProbePaths.has(req.path)) next()
    else attachIdentity(req, res, next)
  })
  app.use(requireTrustedOrigin)

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })
  app.get('/api/ready', (_req, res) => {
    try {
      const { ready, driver, schemaVersion } = storageHealth()
      res.json({ status: 'ready', storage: { ready, driver, schemaVersion } })
    }
    catch { res.status(503).json({ status: 'not-ready' }) }
  })
  app.use('/api/auth', authRouter)
  app.use('/api/homelab', homelabRouter)
  app.use('/api/profile', profileRouter)
  app.use('/api/sync', syncRouter)
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found', code: 'NOT_FOUND' }))
  app.use(handleError)
  return app
}

function handleError(error: unknown, req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (res.headersSent) return next(error)
  // Errors of the body parser and router carry the 4xx status of the request that caused them.
  const { status, type } = (error ?? {}) as { status?: number; type?: string }
  if (status === 413) {
    res.status(413).json({ error: 'Request body is too large', code: 'PAYLOAD_TOO_LARGE', requestId: req.requestId })
    return
  }
  if (type === 'entity.parse.failed') {
    res.status(400).json({ error: 'The request body is not valid JSON', code: 'INVALID_JSON', requestId: req.requestId })
    return
  }
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ error: 'The request could not be read', code: 'BAD_REQUEST', requestId: req.requestId })
    return
  }
  process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', event: 'http.unhandled_error', requestId: req.requestId, message: error instanceof Error ? error.message : 'Unknown error' })}\n`)
  res.status(500).json({ error: 'An internal error occurred', code: 'INTERNAL_ERROR', requestId: req.requestId })
}
