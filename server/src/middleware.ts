import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { canAccessHomelab, config } from './config.ts'
import { verifySession, type Identity } from './auth/session.ts'
import { authenticateApiKey, type ApiKeyScope } from './data/store.ts'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      identity?: Identity
      apiAccess?: { email: string; scopes: ApiKeyScope[]; workspaceIds: string[] }
    }
  }
}

/** Express 4 ignores rejected promises. Without this a failing handler ends the whole process. */
export function asyncHandler(handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => { handler(req, res).catch(next) }
}

export function attachIdentity(req: Request, _res: Response, next: NextFunction): void {
  identify(req).then(() => next(), next)
}

async function identify(req: Request): Promise<void> {
  const token = req.cookies?.[config.session.cookieName]
  req.identity = (await verifySession(token)) ?? undefined
  const authorization = req.header('authorization')
  if (!req.identity && authorization?.startsWith('Bearer ')) {
    req.apiAccess = authenticateApiKey(authorization.slice(7).trim()) ?? undefined
  }
}

export function requireHomelabOrApiKey(req: Request, res: Response, next: NextFunction): void {
  if (req.identity?.canAccessHomelab) return next()
  if (req.apiAccess?.scopes.includes('homelab:read') && req.apiAccess.workspaceIds.includes(config.access.homelabWorkspaceId) && canAccessHomelab(req.apiAccess.email)) return next()
  if (!req.identity && !req.apiAccess) {
    res.status(401).json({ error: 'Not authenticated' })
    return
  }
  res.status(403).json({ error: 'This credential does not have access to the Homelab workspace' })
}

export function requireSession(req: Request, res: Response, next: NextFunction): void {
  if (!req.identity) {
    res.status(401).json({ error: 'Not authenticated' })
    return
  }
  next()
}

export function requireHomelab(req: Request, res: Response, next: NextFunction): void {
  if (!req.identity) {
    res.status(401).json({ error: 'Not authenticated' })
    return
  }
  if (!req.identity.canAccessHomelab) {
    res.status(403).json({ error: 'This account is not permitted to access the Homelab workspace' })
    return
  }
  next()
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(config.session.cookieName, token, {
    httpOnly: true,
    secure: config.session.cookieSecure,
    sameSite: 'lax',
    maxAge: config.session.ttlSeconds * 1000,
    path: '/',
  })
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(config.session.cookieName, { path: '/' })
}
