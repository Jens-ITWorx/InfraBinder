import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { config } from '../config.ts'
import { requireSession } from '../middleware.ts'
import { verifyLocalCredentials } from '../auth/localAuth.ts'
import { signSession } from '../auth/session.ts'
import { setSessionCookie } from '../middleware.ts'
import { rateLimit } from '../security.ts'
import {
  createApiKey,
  getProfile,
  listApiKeys,
  listSecurityEvents,
  recordSecurityEvent,
  revokeApiKey,
  rotateApiKey,
  setPasswordHash,
  updateProfile,
  type ApiKeyScope,
} from '../data/store.ts'

export const profileRouter = Router()

profileRouter.get('/', (req, res) => {
  const identity = req.identity
  if (identity) return res.json(getProfile(identity.email, identity.name, identity.jobTitle))
  if (!req.apiAccess) return res.status(401).json({ error: 'Not authenticated' })
  if (!req.apiAccess.scopes.includes('profile:read')) return res.status(403).json({ error: 'Profile read scope required' })
  const { email, name, jobTitle, avatarUrl } = getProfile(req.apiAccess.email, '', '')
  return res.json({ email, name, jobTitle, avatarUrl })
})

profileRouter.get('/security-events', requireSession, (req, res) => {
  const limit = Number(req.query.limit ?? 25)
  const offset = Number(req.query.offset ?? 0)
  if (!Number.isInteger(limit) || !Number.isInteger(offset) || limit < 1 || limit > 100 || offset < 0) {
    res.status(400).json({ error: 'Invalid pagination parameters' })
    return
  }
  res.json({ events: listSecurityEvents(req.identity!.email, limit, offset), limit, offset })
})

profileRouter.patch('/', requireSession, (req, res) => {
  const identity = req.identity!
  const { name, jobTitle, avatarUrl, preferences } = req.body ?? {}
  const patch: Record<string, unknown> = {}
  const invalid =
    (name !== undefined && (typeof name !== 'string' || name.trim().length > 100)) ||
    (jobTitle !== undefined && (typeof jobTitle !== 'string' || jobTitle.trim().length > 120)) ||
    (avatarUrl !== undefined && (typeof avatarUrl !== 'string' || avatarUrl.length > 500 || (avatarUrl && !/^https:\/\//i.test(avatarUrl)))) ||
    (preferences !== undefined && (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)))
  if (invalid) {
    res.status(400).json({ error: 'Invalid profile fields', code: 'VALIDATION_ERROR', requestId: req.requestId })
    return
  }
  if (typeof name === 'string') patch.name = name.trim()
  if (typeof jobTitle === 'string') patch.jobTitle = jobTitle.trim()
  if (typeof avatarUrl === 'string') patch.avatarUrl = avatarUrl
  if (preferences && typeof preferences === 'object') patch.preferences = { compactView: preferences.compactView === true }
  res.json(updateProfile(identity.email, patch))
})

profileRouter.post('/password', requireSession, rateLimit({ namespace: 'password-change', windowMs: 15 * 60_000, maxAttempts: 5, lockMs: 60_000, resetOnSuccess: true }), async (req, res) => {
  const identity = req.identity!
  if (identity.provider !== 'local') {
    res.status(400).json({ error: 'Password is managed by your identity provider' })
    return
  }
  const { currentPassword, newPassword } = req.body ?? {}
  if (typeof currentPassword !== 'string' || currentPassword.length > 256) {
    res.status(400).json({ error: 'Invalid current password', code: 'VALIDATION_ERROR', requestId: req.requestId })
    return
  }
  if (typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 256) {
    res.status(400).json({ error: 'New password must contain between 12 and 256 characters' })
    return
  }
  if (!(await verifyLocalCredentials({ email: config.localAdmin.email, password: currentPassword }))) {
    res.status(401).json({ error: 'Current password is incorrect' })
    return
  }
  setPasswordHash(identity.email, bcrypt.hashSync(newPassword, 12))
  recordSecurityEvent('password.changed', identity.email)
  setSessionCookie(res, await signSession(identity))
  const profile = getProfile(identity.email, identity.name, identity.jobTitle)
  res.json({ ok: true, lastPasswordChangeAt: profile.lastPasswordChangeAt })
})

profileRouter.post('/api-keys', requireSession, rateLimit({ namespace: 'api-key-create', windowMs: 60_000, maxAttempts: 10, lockMs: 60_000 }), (req, res) => {
  const identity = req.identity!
  const label = String(req.body?.label ?? '').trim()
  if (!label || label.length > 80) {
    res.status(400).json({ error: 'Key label must contain between 1 and 80 characters' })
    return
  }
  const requestedScopes = Array.isArray(req.body?.scopes) ? req.body.scopes : ['profile:read']
  const allowedScopes: ApiKeyScope[] = identity.canAccessHomelab ? ['profile:read', 'homelab:read'] : ['profile:read']
  const scopes = requestedScopes.filter((scope: unknown): scope is ApiKeyScope => allowedScopes.includes(scope as ApiKeyScope))
  if (!scopes.length || scopes.length !== requestedScopes.length) {
    res.status(400).json({ error: 'One or more requested API key scopes are invalid' })
    return
  }
  const requestedWorkspaceIds = Array.isArray(req.body?.workspaceIds) ? req.body.workspaceIds : []
  const workspaceIds = requestedWorkspaceIds.filter((id: unknown): id is string =>
    typeof id === 'string' && (id !== config.access.homelabWorkspaceId || identity.canAccessHomelab),
  )
  if (workspaceIds.length !== requestedWorkspaceIds.length) {
    res.status(400).json({ error: 'One or more requested workspaces are not permitted' })
    return
  }
  const expiresAt = req.body?.expiresAt ? new Date(String(req.body.expiresAt)) : null
  if (expiresAt && (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date())) {
    res.status(400).json({ error: 'API key expiry must be a valid future date' })
    return
  }

  const secret = `ib_live_${randomBytes(24).toString('hex')}`
  try {
    const key = createApiKey({
      canAccessHomelab: identity.canAccessHomelab,
      email: identity.email,
      label,
      secret,
      tokenHint: `ib_live_••••${secret.slice(-4)}`,
      scopes,
      workspaceIds,
      expiresAt: expiresAt?.toISOString() ?? null,
    })
    recordSecurityEvent('api_key.created', identity.email, { keyId: key.id, scopes, workspaceIds })
    res.status(201).json({ key, secret, apiKeys: listApiKeys(identity.email) })
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: api_keys.profile_email, api_keys.label/.test(error.message)) {
      res.status(409).json({ error: 'An API key with this label already exists' })
      return
    }
    throw error
  }
})

profileRouter.delete('/api-keys/:id', requireSession, (req, res) => {
  const identity = req.identity!
  if (!revokeApiKey(identity.email, req.params.id)) {
    res.status(404).json({ error: 'Active API key not found' })
    return
  }
  recordSecurityEvent('api_key.revoked', identity.email, { keyId: req.params.id })
  res.json({ apiKeys: listApiKeys(identity.email) })
})

profileRouter.post('/api-keys/:id/rotate', requireSession, rateLimit({ namespace: 'api-key-rotate', windowMs: 60_000, maxAttempts: 10, lockMs: 60_000 }), (req, res) => {
  const identity = req.identity!
  const secret = `ib_live_${randomBytes(24).toString('hex')}`
  const key = rotateApiKey({ email: identity.email, id: req.params.id, secret, tokenHint: `ib_live_••••${secret.slice(-4)}`, canAccessHomelab: identity.canAccessHomelab })
  if (!key) {
    res.status(404).json({ error: 'Active API key not found' })
    return
  }
  recordSecurityEvent('api_key.rotated', identity.email, { previousKeyId: req.params.id, keyId: key.id })
  res.json({ key, secret, apiKeys: listApiKeys(identity.email) })
})
