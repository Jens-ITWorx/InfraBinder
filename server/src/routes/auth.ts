import { Router } from 'express'
import { createHash } from 'node:crypto'
import { config, entraSignInAllowed } from '../config.ts'
import { verifyLocalCredentials } from '../auth/localAuth.ts'
import { verifyEntraToken } from '../auth/entra.ts'
import { buildIdentity, signSession, type Identity } from '../auth/session.ts'
import { clearSessionCookie, requireSession, setSessionCookie } from '../middleware.ts'
import { getProfile, incrementSessionVersion, recordSecurityEvent, revokeSession } from '../data/store.ts'
import { rateLimit } from '../security.ts'

export const authRouter = Router()

function publicIdentity(identity: Identity) {
  return {
    email: identity.email,
    name: identity.name,
    jobTitle: identity.jobTitle,
    provider: identity.provider,
    mfa: identity.mfa,
    canAccessHomelab: identity.canAccessHomelab,
    tenantId: identity.tenantId,
  }
}

async function completeLogin(identity: Identity) {
  const token = await signSession(identity)
  const profile = getProfile(identity.email, identity.name, identity.jobTitle)
  return { token, profile }
}

// Public: lets the SPA know how to render the Entra button (real vs demo).
authRouter.get('/config', (_req, res) => {
  res.json({
    entraConfigured: config.entra.configured,
    allowDemoEntra: config.entra.allowDemoFallback,
    clientId: config.entra.clientId,
    tenantId: config.entra.tenantId,
    localAuthEnabled: config.localAdmin.enabled,
    publicAppUrl: config.publicAppUrl,
  })
})

// Local email + password login (built-in administrator).
authRouter.post(
  '/login',
  rateLimit({ namespace: 'local-login-ip', windowMs: 15 * 60_000, maxAttempts: 30, lockMs: 30_000, resetOnSuccess: true }),
  rateLimit({ namespace: 'local-login-account', windowMs: 15 * 60_000, maxAttempts: 5, lockMs: 30_000, account: (req) => String(req.body?.email ?? ''), resetOnSuccess: true }),
  async (req, res) => {
  if (!config.localAdmin.enabled) {
    res.status(404).json({ error: 'Sign-in is not available' })
    return
  }
  const { email, password } = req.body ?? {}
  if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 256) {
    res.status(400).json({ error: 'Invalid sign-in request', code: 'VALIDATION_ERROR', requestId: req.requestId })
    return
  }
  const ok = await verifyLocalCredentials({ email, password })
  if (!ok) {
    recordSecurityEvent('login.failed', String(email ?? ''), { provider: 'local' }, req.requestId)
    res.status(401).json({ error: 'Email address or password is incorrect' })
    return
  }
  const identity = buildIdentity({
    sub: `local:${config.localAdmin.email}`,
    email: config.localAdmin.email,
    name: config.localAdmin.name,
    jobTitle: config.localAdmin.jobTitle,
    provider: 'local',
    mfa: false,
  })
  const { token, profile } = await completeLogin(identity)
  recordSecurityEvent('login.succeeded', identity.email, { provider: 'local' }, req.requestId)
  setSessionCookie(res, token)
  res.json({ identity: publicIdentity(identity), profile })
  },
)

// Entra ID login. Real mode verifies the token server-side; demo fallback keeps
// the environment coupling by only accepting allow-listed accounts.
authRouter.post('/entra', rateLimit({ namespace: 'entra-login', windowMs: 10 * 60_000, maxAttempts: 10, lockMs: 30_000, resetOnSuccess: config.entra.configured }), async (req, res) => {
  const { idToken, email, name } = req.body ?? {}

  try {
    if (config.entra.configured) {
      if (typeof idToken !== 'string' || !idToken || idToken.length > 20_000) {
        res.status(400).json({ error: 'Missing Entra ID token' })
        return
      }
      const claims = await verifyEntraToken(idToken)
      if (!entraSignInAllowed(claims.email)) {
        res.status(403).json({ error: 'Dit Entra ID-account heeft geen toegang tot deze omgeving' })
        return
      }
      const identity = buildIdentity({
        sub: `entra:${claims.oid}`,
        email: claims.email,
        name: claims.name,
        jobTitle: 'Entra ID account',
        provider: 'entra',
        tenantId: claims.tenantId,
        mfa: claims.mfa,
      })
      const { token, profile } = await completeLogin(identity)
      setSessionCookie(res, token)
      res.json({ identity: publicIdentity(identity), profile })
      return
    }

    if (config.entra.allowDemoFallback) {
      if (
        (email !== undefined && (typeof email !== 'string' || email.trim().length > 254)) ||
        (name !== undefined && (typeof name !== 'string' || name.trim().length > 100))
      ) {
        res.status(400).json({ error: 'Invalid Entra demo request', code: 'VALIDATION_ERROR', requestId: req.requestId })
        return
      }
      const demoEmail = String(email ?? '').trim().toLowerCase()
      if (!demoEmail) {
        res.status(400).json({ error: 'Missing email for demo Entra sign-in' })
        return
      }
      if (!entraSignInAllowed(demoEmail)) {
        res.status(403).json({ error: 'Dit Entra ID-account heeft geen toegang tot deze omgeving' })
        return
      }
      const isolatedDemoEmail = `demo-${createHash('sha256').update(demoEmail).digest('hex').slice(0, 16)}@infrabinder.invalid`
      const identity = buildIdentity({
        sub: `entra-demo:${isolatedDemoEmail}`,
        email: isolatedDemoEmail,
        name: typeof name === 'string' ? name.trim() || demoEmail : demoEmail,
        jobTitle: 'Entra ID (demo)',
        provider: 'entra-demo',
        tenantId: config.entra.tenantId || 'demo-tenant',
        mfa: false,
      })
      const { token, profile } = await completeLogin(identity)
      setSessionCookie(res, token)
      res.json({ identity: publicIdentity(identity), profile })
      return
    }

    res.status(400).json({ error: 'Entra ID sign-in is not available on this server' })
  } catch (error) {
    res.status(401).json({ error: 'Entra ID-token kon niet worden gevalideerd' })
    void error
  }
})

authRouter.get('/session', (req, res) => {
  if (!req.identity) {
    res.json({ authenticated: false })
    return
  }
  const profile = getProfile(req.identity.email, req.identity.name, req.identity.jobTitle)
  res.json({ authenticated: true, identity: publicIdentity(req.identity), profile })
})

authRouter.post('/logout', requireSession, (req, res) => {
  if (req.identity?.sessionId && req.identity.sessionExpiresAt) {
    revokeSession(req.identity.sessionId, req.identity.email, req.identity.sessionExpiresAt)
  }
  recordSecurityEvent('session.logged_out', req.identity?.email)
  clearSessionCookie(res)
  res.json({ ok: true })
})

authRouter.post('/logout-all', requireSession, (req, res) => {
  incrementSessionVersion(req.identity!.email)
  recordSecurityEvent('session.logged_out_all', req.identity!.email)
  clearSessionCookie(res)
  res.json({ ok: true })
})
