import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { config } from './config.ts'
import { attachIdentity } from './middleware.ts'
import { authRouter } from './routes/auth.ts'
import { homelabRouter } from './routes/homelab.ts'
import { profileRouter } from './routes/profile.ts'
import { syncRouter } from './routes/sync.ts'
import { requestContext, requireTrustedOrigin, structuredRequestLog } from './security.ts'
import { storageHealth } from './data/store.ts'

const publicProbePaths = new Set(['/health', '/ready', '/auth/config'])

export function createApp() {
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
    const maintenanceMarker = resolve(process.env.STATE_DIR ?? './data', '.deployment-read-only')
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
    else void attachIdentity(req, res, next)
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
  app.use((error: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if ((error as { type?: string; status?: number })?.type === 'entity.too.large' || (error as { status?: number })?.status === 413) {
      res.status(413).json({ error: 'Request body is too large', code: 'PAYLOAD_TOO_LARGE', requestId: req.requestId })
      return
    }
    process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', event: 'http.unhandled_error', requestId: req.requestId, message: error instanceof Error ? error.message : 'Unknown error' })}\n`)
    res.status(500).json({ error: 'An internal error occurred', code: 'INTERNAL_ERROR', requestId: req.requestId })
  })
  return app
}
