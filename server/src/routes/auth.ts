import { Router, type Request, type Response } from 'express'
import { createHash } from 'node:crypto'
import { canonicalAccountEmail, config, entraSignInAllowed } from '../config.ts'
import { verifyLocalCredentials } from '../auth/localAuth.ts'
import { verifyEntraToken, type EntraClaims } from '../auth/entra.ts'
import { buildIdentity, signSession, type Identity } from '../auth/session.ts'
import { asyncHandler, clearSessionCookie, requireSession, setSessionCookie } from '../middleware.ts'
import { getProfile, incrementSessionVersion, isKnownLoginAddress, recordSecurityEvent, rememberLoginAddress, resolveEntraAccount, revokeSession } from '../data/store.ts'
import { clientAddressHash, rateLimit } from '../security.ts'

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

async function completeLogin(res: Response, identity: Identity, onSignedIn?: () => void) {
  const token = await signSession(identity)
  const profile = getProfile(identity.email, identity.name, identity.jobTitle)
  onSignedIn?.()
  setSessionCookie(res, token)
  res.json({ identity: publicIdentity(identity), profile })
}

function refuseEntraAccount(res: Response) {
  res.status(403).json({ error: 'This account does not have access to this InfraBinder environment', code: 'ACCOUNT_NOT_ALLOWED' })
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

const loginAccount = (req: Request) => String(req.body?.email ?? '')

/**
 * Three limits protect the local password. The two per address stop one source.
 * The slower one per account stops a distributed attack, and skips addresses
 * that signed in to this account before, so an attacker elsewhere cannot lock
 * the owner out. All of them treat unknown accounts exactly like existing ones.
 */
const loginLimits = [
  rateLimit({ namespace: 'local-login-ip', windowMs: 15 * 60_000, maxAttempts: 30, lockMs: 30_000, resetOnSuccess: true }),
  rateLimit({ namespace: 'local-login-account', windowMs: 15 * 60_000, maxAttempts: 5, lockMs: 30_000, account: loginAccount, perAddress: true, resetOnSuccess: true }),
  rateLimit({ namespace: 'local-login-global', windowMs: 60 * 60_000, maxAttempts: 50, lockMs: 60_000, account: loginAccount, countFailuresOnly: true, exempt: (req) => isKnownLoginAddress(loginAccount(req).trim(), clientAddressHash(req)) }),
]

// Local email + password login (built-in administrator).
authRouter.post('/login', ...loginLimits, asyncHandler(async (req, res) => {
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
    recordSecurityEvent('login.failed', email, { provider: 'local' }, req.requestId)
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
  await completeLogin(res, identity, () => {
    rememberLoginAddress(config.localAdmin.email, clientAddressHash(req))
    recordSecurityEvent('login.succeeded', identity.email, { provider: 'local' }, req.requestId)
  })
}))

// The simulated flow cannot hide which address works, because working is what
// it answers. Refusals look the same for every reason and are strictly limited.
const demoRefusalLimit = rateLimit({ namespace: 'entra-demo-refused', windowMs: 15 * 60_000, maxAttempts: 5, lockMs: 60_000, countFailuresOnly: true, exempt: () => config.entra.configured })

// Entra ID login. Real mode verifies the token server-side; demo fallback keeps
// the environment coupling by only accepting allow-listed accounts.
authRouter.post(
  '/entra',
  rateLimit({ namespace: 'entra-login', windowMs: 10 * 60_000, maxAttempts: 10, lockMs: 30_000, resetOnSuccess: config.entra.configured }),
  demoRefusalLimit,
  asyncHandler(async (req, res) => {
    if (config.entra.configured) await signInWithEntra(req, res)
    else if (config.entra.allowDemoFallback) await signInWithDemoEntra(req, res)
    else res.status(400).json({ error: 'Entra ID sign-in is not available on this server' })
  }),
)

async function signInWithEntra(req: Request, res: Response): Promise<void> {
  const { idToken } = req.body ?? {}
  if (typeof idToken !== 'string' || !idToken || idToken.length > 20_000) {
    res.status(400).json({ error: 'Missing Entra ID token' })
    return
  }
  let claims: EntraClaims
  try {
    claims = await verifyEntraToken(idToken)
  } catch (error) {
    const reason = (error as { code?: string })?.code ?? (error instanceof Error ? error.message : 'unknown')
    process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), level: 'warn', event: 'entra.token_rejected', requestId: req.requestId, reason })}\n`)
    res.status(401).json({ error: 'The Entra ID token could not be validated', code: 'INVALID_TOKEN' })
    return
  }
  const account = resolveEntraAccount({ tenantId: claims.tenantId, objectId: claims.oid, email: claims.email, isAllowed: entraSignInAllowed })
  if (account.status === 'identity_mismatch') {
    recordSecurityEvent('entra.identity_mismatch', canonicalAccountEmail(claims.email), {}, req.requestId, clientAddressHash(req))
    res.status(403).json({ error: 'This address is linked to a different Microsoft account. Ask the gateway administrator to reset the link.', code: 'ENTRA_IDENTITY_MISMATCH' })
    return
  }
  if (account.status === 'not_allowed') return refuseEntraAccount(res)
  await completeLogin(res, buildIdentity({
    sub: `entra:${claims.oid}`,
    email: account.email,
    name: claims.name,
    jobTitle: 'Entra ID account',
    provider: 'entra',
    tenantId: claims.tenantId,
    mfa: claims.mfa,
  }))
}

async function signInWithDemoEntra(req: Request, res: Response): Promise<void> {
  const { email, name } = req.body ?? {}
  if (name !== undefined && (typeof name !== 'string' || name.trim().length > 100)) {
    res.status(400).json({ error: 'Invalid Entra demo request', code: 'VALIDATION_ERROR', requestId: req.requestId })
    return
  }
  const demoEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (!entraSignInAllowed(demoEmail)) return refuseEntraAccount(res)
  const isolatedDemoEmail = `demo-${createHash('sha256').update(demoEmail).digest('hex').slice(0, 16)}@infrabinder.invalid`
  await completeLogin(res, buildIdentity({
    sub: `entra-demo:${isolatedDemoEmail}`,
    email: isolatedDemoEmail,
    name: name?.trim() || demoEmail,
    jobTitle: 'Entra ID (demo)',
    provider: 'entra-demo',
    tenantId: config.entra.tenantId || 'demo-tenant',
    mfa: false,
  }))
}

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
