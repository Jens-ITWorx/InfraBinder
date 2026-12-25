import { createHash, randomUUID } from 'node:crypto'
import { DATABASE_PATH, db, normalizePreferences, transaction, upsertProfileRow } from './database.ts'

export { closeStore, closeStore as closeStoreForTests } from './database.ts'
export * from './backup.ts'
export * from './syncStore.ts'

export type ApiKeyScope = 'homelab:read' | 'profile:read'

export type ApiKey = {
  id: string
  label: string
  tokenHint: string
  createdAt: string
  expiresAt: string | null
  lastUsedAt: string | null
  status: 'active' | 'revoked'
  scopes: ApiKeyScope[]
  workspaceIds: string[]
}

export type UserPreferences = {
  compactView: boolean
}

export type UserProfile = {
  email: string
  name: string
  jobTitle: string
  avatarUrl: string
  preferences: UserPreferences
  apiKeys: ApiKey[]
  lastPasswordChangeAt: string
}

const MAX_ACTIVE_SESSIONS_PER_PROFILE = 20
const MAX_ACTIVE_SESSIONS = 5_000
const MAX_SECURITY_EVENTS = 10_000
/** Anyone can cause these without signing in. Each has its own limit, so they never push out what happened to an account. */
const OUTSIDER_EVENTS = ['login.failed', 'entra.identity_mismatch', 'request.origin_rejected', 'rate_limit.triggered']
const MAX_OUTSIDER_EVENTS_PER_TYPE = 2_000
const SECURITY_EVENT_RETENTION_MS = 90 * 24 * 60 * 60 * 1_000
const MAX_KNOWN_LOGIN_ADDRESSES = 20
const KNOWN_LOGIN_ADDRESS_RETENTION_MS = 90 * 24 * 60 * 60 * 1_000

function apiKeysFor(email: string): ApiKey[] {
  return db().prepare('SELECT * FROM api_keys WHERE profile_email = ? ORDER BY created_at DESC').all(email.toLowerCase()).map((row) => {
    const value = row as Record<string, string | null>
    return {
      id: String(value.id), label: String(value.label), tokenHint: String(value.token_hint),
      createdAt: String(value.created_at), expiresAt: value.expires_at, lastUsedAt: value.last_used_at,
      status: value.revoked_at ? 'revoked' : 'active',
      scopes: JSON.parse(String(value.scopes_json)) as ApiKeyScope[],
      workspaceIds: JSON.parse(String(value.workspace_ids_json)) as string[],
    }
  })
}

function profileFromRow(row: Record<string, unknown>): UserProfile {
  const email = String(row.email)
  return {
    email,
    name: String(row.name),
    jobTitle: String(row.job_title),
    avatarUrl: String(row.avatar_url),
    preferences: normalizePreferences(JSON.parse(String(row.preferences_json))),
    apiKeys: apiKeysFor(email),
    lastPasswordChangeAt: String(row.password_changed_at),
  }
}

export function getProfile(email: string, fallbackName: string, fallbackTitle: string): UserProfile {
  const key = email.toLowerCase()
  let row = db().prepare('SELECT * FROM profiles WHERE email = ?').get(key) as Record<string, unknown> | undefined
  if (!row) {
    upsertProfileRow(db(), key, fallbackName, fallbackTitle, '', { compactView: false })
    row = db().prepare('SELECT * FROM profiles WHERE email = ?').get(key) as Record<string, unknown>
  }
  return profileFromRow(row)
}

export function getPasswordHash(email: string): string | null {
  const row = db().prepare('SELECT password_hash FROM profiles WHERE email = ?').get(email.toLowerCase()) as { password_hash?: string } | undefined
  return row?.password_hash ?? null
}

export function getSessionVersion(email: string): number {
  const row = db().prepare('SELECT session_version FROM profiles WHERE email = ?').get(email.toLowerCase()) as { session_version?: number } | undefined
  return row?.session_version ?? 1
}

export function revokeSession(jti: string, email: string, expiresAt: string): void {
  db().prepare('INSERT OR REPLACE INTO revoked_sessions(jti,profile_email,expires_at,revoked_at) VALUES(?,?,?,?)')
    .run(jti, email.toLowerCase(), expiresAt, new Date().toISOString())
  db().prepare('DELETE FROM active_sessions WHERE jti=?').run(jti)
}

export function registerSession(jti: string, email: string, expiresAt: string): void {
  const now = new Date().toISOString()
  const normalizedEmail = email.toLowerCase()
  transaction(db(), (target) => {
    target.prepare('DELETE FROM active_sessions WHERE expires_at <= ?').run(now)
    target.prepare('INSERT INTO active_sessions(jti,profile_email,created_at,last_seen_at,expires_at) VALUES(?,?,?,?,?)')
      .run(jti, normalizedEmail, now, now, expiresAt)
    target.prepare(`DELETE FROM active_sessions WHERE jti IN (
      SELECT jti FROM active_sessions WHERE profile_email=? ORDER BY last_seen_at DESC, created_at DESC LIMIT -1 OFFSET ?
    )`).run(normalizedEmail, MAX_ACTIVE_SESSIONS_PER_PROFILE)
    target.prepare(`DELETE FROM active_sessions WHERE jti IN (
      SELECT jti FROM active_sessions ORDER BY last_seen_at DESC, created_at DESC LIMIT -1 OFFSET ?
    )`).run(MAX_ACTIVE_SESSIONS)
  })
}

export function validateAndTouchSession(jti: string, idleTimeoutSeconds: number): boolean {
  const row = db().prepare('SELECT last_seen_at,expires_at FROM active_sessions WHERE jti=?').get(jti) as { last_seen_at?: string; expires_at?: string } | undefined
  if (!row?.last_seen_at || !row.expires_at) return false
  const now = Date.now()
  if (new Date(row.expires_at).getTime() <= now || now - new Date(row.last_seen_at).getTime() > idleTimeoutSeconds * 1000) {
    db().prepare('DELETE FROM active_sessions WHERE jti=?').run(jti)
    return false
  }
  db().prepare('UPDATE active_sessions SET last_seen_at=? WHERE jti=?').run(new Date(now).toISOString(), jti)
  return true
}

export function isSessionRevoked(jti: string): boolean {
  db().prepare('DELETE FROM revoked_sessions WHERE expires_at <= ?').run(new Date().toISOString())
  return Boolean(db().prepare('SELECT 1 FROM revoked_sessions WHERE jti=?').get(jti))
}

export function incrementSessionVersion(email: string): void {
  getProfile(email, '', '')
  db().prepare('UPDATE profiles SET session_version=session_version+1, updated_at=? WHERE email=?')
    .run(new Date().toISOString(), email.toLowerCase())
  db().prepare('DELETE FROM active_sessions WHERE profile_email=?').run(email.toLowerCase())
}

export function setPasswordHash(email: string, hash: string): void {
  getProfile(email, '', '')
  db().prepare('UPDATE profiles SET password_hash=?, password_changed_at=?, session_version=session_version+1, updated_at=? WHERE email=?')
    .run(hash, new Date().toISOString(), new Date().toISOString(), email.toLowerCase())
}

/**
 * Compares the configured password hash with the one this database last ran
 * with. A new hash discards the password set in the interface and every session
 * of the account. A database that has no baseline yet only records it.
 */
export function adoptEnvironmentPassword(input: { email: string; fingerprint: string; mayReplace: boolean }): boolean {
  const email = input.email.toLowerCase()
  const key = `local_password_baseline:${email}`
  return transaction(db(), (target) => {
    const baseline = target.prepare('SELECT value FROM gateway_settings WHERE key=?').get(key) as { value: string } | undefined
    if (baseline && (baseline.value === input.fingerprint || !input.mayReplace)) return false
    const now = new Date().toISOString()
    target.prepare(`INSERT INTO gateway_settings(key,value,updated_at) VALUES(?,?,?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`).run(key, input.fingerprint, now)
    if (!baseline) return false
    target.prepare('UPDATE profiles SET password_hash=NULL,password_changed_at=?,session_version=session_version+1,updated_at=? WHERE email=?').run(now, now, email)
    target.prepare('DELETE FROM active_sessions WHERE profile_email=?').run(email)
    // Only the local account uses this table, under its sign-in address rather than the profile address.
    target.exec('DELETE FROM known_login_addresses')
    return true
  })
}

export function rememberLoginAddress(email: string, addressHash: string): void {
  const key = email.toLowerCase()
  const now = new Date()
  transaction(db(), (target) => {
    target.prepare(`INSERT INTO known_login_addresses(profile_email,address_hash,last_seen_at) VALUES(?,?,?)
      ON CONFLICT(profile_email,address_hash) DO UPDATE SET last_seen_at=excluded.last_seen_at`).run(key, addressHash, now.toISOString())
    target.prepare('DELETE FROM known_login_addresses WHERE last_seen_at < ?').run(new Date(now.getTime() - KNOWN_LOGIN_ADDRESS_RETENTION_MS).toISOString())
    target.prepare(`DELETE FROM known_login_addresses WHERE profile_email=? AND address_hash NOT IN (
      SELECT address_hash FROM known_login_addresses WHERE profile_email=? ORDER BY last_seen_at DESC LIMIT ?
    )`).run(key, key, MAX_KNOWN_LOGIN_ADDRESSES)
  })
}

export function isKnownLoginAddress(email: string, addressHash: string): boolean {
  return Boolean(db().prepare('SELECT 1 FROM known_login_addresses WHERE profile_email=? AND address_hash=? AND last_seen_at >= ?')
    .get(email.toLowerCase(), addressHash, new Date(Date.now() - KNOWN_LOGIN_ADDRESS_RETENTION_MS).toISOString()))
}

export type EntraAccount = { status: 'ok'; email: string } | { status: 'not_allowed' } | { status: 'identity_mismatch' }

/**
 * Entra addresses can change hands; `tid` and `oid` cannot. The address decides
 * once, at the first sign-in, which account a Microsoft identity belongs to.
 * After that the binding decides: a renamed user keeps the account, and somebody
 * else who receives the address later does not get it.
 */
export function resolveEntraAccount(input: { tenantId: string; objectId: string; email: string; isAllowed: (email: string) => boolean }): EntraAccount {
  const email = input.email.toLowerCase()
  return transaction(db(), (target) => {
    const now = new Date().toISOString()
    const bound = target.prepare('SELECT email FROM entra_identities WHERE tenant_id=? AND object_id=?').get(input.tenantId, input.objectId) as { email: string } | undefined
    if (bound && input.isAllowed(bound.email)) {
      target.prepare('UPDATE entra_identities SET last_seen_at=? WHERE tenant_id=? AND object_id=?').run(now, input.tenantId, input.objectId)
      return { status: 'ok', email: bound.email }
    }
    if (!input.isAllowed(email)) return { status: 'not_allowed' }
    if (target.prepare('SELECT 1 FROM entra_identities WHERE tenant_id=? AND email=?').get(input.tenantId, email)) return { status: 'identity_mismatch' }
    target.prepare(`INSERT INTO entra_identities(tenant_id,object_id,email,bound_at,last_seen_at) VALUES(?,?,?,?,?)
      ON CONFLICT(tenant_id,object_id) DO UPDATE SET email=excluded.email,bound_at=excluded.bound_at,last_seen_at=excluded.last_seen_at`)
      .run(input.tenantId, input.objectId, email, now, now)
    return { status: 'ok', email }
  })
}

/** Lets a recreated Microsoft account take over the address again. Operator command only. */
export function unbindEntraIdentity(email: string): number {
  return Number(db().prepare('DELETE FROM entra_identities WHERE email=?').run(email.trim().toLowerCase()).changes)
}

export function updateProfile(email: string, patch: Partial<UserProfile>): UserProfile {
  const current = getProfile(email, patch.name ?? '', patch.jobTitle ?? '')
  upsertProfileRow(db(), email, patch.name ?? current.name, patch.jobTitle ?? current.jobTitle, patch.avatarUrl ?? current.avatarUrl, patch.preferences ?? current.preferences, undefined, current.lastPasswordChangeAt)
  return getProfile(email, '', '')
}

export function hashApiSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex')
}

export function createApiKey(input: { email: string; label: string; secret: string; tokenHint: string; scopes: ApiKeyScope[]; workspaceIds: string[]; expiresAt: string | null; canAccessHomelab?: boolean }): ApiKey {
  getProfile(input.email, '', '')
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  transaction(db(), (target) => {
    target.prepare(`INSERT INTO api_keys(id,profile_email,label,secret_hash,token_hint,scopes_json,workspace_ids_json,created_at,expires_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(id, input.email.toLowerCase(), input.label, hashApiSecret(input.secret), input.tokenHint, JSON.stringify(input.scopes), JSON.stringify(input.workspaceIds), createdAt, input.expiresAt)
    if (input.canAccessHomelab && input.scopes.includes('homelab:read')) {
      target.prepare('INSERT INTO entra_homelab_key_grants(key_id) VALUES (?)').run(id)
    }
  })
  return apiKeysFor(input.email).find((key) => key.id === id)!
}

export function revokeApiKey(email: string, id: string): boolean {
  const result = db().prepare('UPDATE api_keys SET revoked_at=? WHERE id=? AND profile_email=? AND revoked_at IS NULL').run(new Date().toISOString(), id, email.toLowerCase())
  return result.changes > 0
}

export function rotateApiKey(input: { email: string; id: string; secret: string; tokenHint: string; canAccessHomelab?: boolean }): ApiKey | null {
  return transaction(db(), (target) => {
    const old = target.prepare('SELECT * FROM api_keys WHERE id=? AND profile_email=? AND revoked_at IS NULL').get(input.id, input.email.toLowerCase()) as Record<string, string | null> | undefined
    if (!old) return null
    const protectedKey = (JSON.parse(String(old.scopes_json)) as ApiKeyScope[]).includes('homelab:read')
    if (protectedKey && !input.canAccessHomelab) return null
    const now = new Date().toISOString()
    const id = randomUUID()
    target.prepare('UPDATE api_keys SET revoked_at=? WHERE id=?').run(now, input.id)
    target.prepare(`INSERT INTO api_keys(id,profile_email,label,secret_hash,token_hint,scopes_json,workspace_ids_json,created_at,expires_at)
      VALUES(?,?,?,?,?,?,?,?,?)`).run(id, input.email.toLowerCase(), String(old.label), hashApiSecret(input.secret), input.tokenHint, String(old.scopes_json), String(old.workspace_ids_json), now, old.expires_at)
    if (protectedKey) target.prepare('INSERT INTO entra_homelab_key_grants(key_id) VALUES (?)').run(id)
    return apiKeysFor(input.email).find((key) => key.id === id)!
  })
}

export function authenticateApiKey(secret: string): { email: string; scopes: ApiKeyScope[]; workspaceIds: string[] } | null {
  const row = db().prepare(`SELECT api_keys.*, grants.key_id AS granted_key FROM api_keys
    LEFT JOIN entra_homelab_key_grants AS grants ON grants.key_id = api_keys.id
    WHERE secret_hash=? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`)
    .get(hashApiSecret(secret), new Date().toISOString()) as Record<string, string> | undefined
  if (!row) return null
  db().prepare('UPDATE api_keys SET last_used_at=? WHERE id=?').run(new Date().toISOString(), row.id)
  const scopes = JSON.parse(row.scopes_json) as ApiKeyScope[]
  return { email: row.profile_email, scopes: scopes.filter((scope) => scope !== 'homelab:read' || Boolean(row.granted_key)), workspaceIds: JSON.parse(row.workspace_ids_json) }
}

export function listApiKeys(email: string): ApiKey[] { return apiKeysFor(email) }

export function recordSecurityEvent(eventType: string, profileEmail?: string, detail: Record<string, unknown> = {}, requestId?: string, ipHash?: string): void {
  const now = new Date()
  transaction(db(), (target) => {
    target.prepare('DELETE FROM security_events WHERE occurred_at < ?').run(new Date(now.getTime() - SECURITY_EVENT_RETENTION_MS).toISOString())
    target.prepare('INSERT INTO security_events(id,occurred_at,event_type,profile_email,request_id,ip_hash,detail_json) VALUES(?,?,?,?,?,?,?)')
      .run(randomUUID(), now.toISOString(), eventType, profileEmail?.toLowerCase() ?? null, requestId ?? null, ipHash ?? null, JSON.stringify(detail))
    const outsider = OUTSIDER_EVENTS.includes(eventType)
    const types = outsider ? [eventType] : OUTSIDER_EVENTS
    target.prepare(`DELETE FROM security_events WHERE id IN (
      SELECT id FROM security_events WHERE event_type ${outsider ? 'IN' : 'NOT IN'} (${types.map(() => '?').join(',')})
      ORDER BY occurred_at DESC, id DESC LIMIT -1 OFFSET ?
    )`).run(...types, outsider ? MAX_OUTSIDER_EVENTS_PER_TYPE : MAX_SECURITY_EVENTS)
  })
}

export type SecurityEvent = { id: string; occurredAt: string; eventType: string; requestId: string | null; detail: Record<string, unknown> }

export function listSecurityEvents(email: string, limit = 50, offset = 0): SecurityEvent[] {
  return db().prepare('SELECT id,occurred_at,event_type,request_id,detail_json FROM security_events WHERE profile_email=? ORDER BY occurred_at DESC LIMIT ? OFFSET ?')
    .all(email.toLowerCase(), Math.min(100, Math.max(1, limit)), Math.max(0, offset)).map((row) => {
      const value = row as Record<string, string | null>
      return { id: String(value.id), occurredAt: String(value.occurred_at), eventType: String(value.event_type), requestId: value.request_id, detail: JSON.parse(String(value.detail_json)) }
    })
}

export function storageHealth(): { ready: boolean; driver: 'sqlite'; schemaVersion: number; path: string } {
  const row = db().prepare('SELECT MAX(version) AS version FROM schema_migrations').get() as { version: number }
  db().prepare('SELECT 1').get()
  return { ready: true, driver: 'sqlite', schemaVersion: row.version, path: DATABASE_PATH }
}
