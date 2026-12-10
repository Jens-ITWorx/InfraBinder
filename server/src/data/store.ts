import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type ApiKeyScope = 'homelab:read' | 'profile:read'
export type WorkspaceRole = 'owner' | 'administrator' | 'editor' | 'reviewer' | 'field_technician' | 'viewer'

export type SyncedWorkspace = {
  id: string
  organizationId: string
  name: string
  version: number
  encryptedPayload: string
  checksum: string
  updatedAt: string
  updatedBy: string
  role: WorkspaceRole
}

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

type LegacyProfile = UserProfile & { passwordHash?: string }
type LegacyStore = { profiles?: Record<string, LegacyProfile> }

const STATE_DIR = resolve(process.env.STATE_DIR ?? './data')
const DATABASE_PATH = resolve(STATE_DIR, 'infrabinder.sqlite')
const LEGACY_STATE_PATH = resolve(STATE_DIR, 'app-state.json')
const MAX_ACTIVE_SESSIONS_PER_PROFILE = 20
const MAX_ACTIVE_SESSIONS = 5_000
const MAX_SECURITY_EVENTS = 10_000
const SECURITY_EVENT_RETENTION_MS = 90 * 24 * 60 * 60 * 1_000
let database: DatabaseSync | undefined

function db(): DatabaseSync {
  if (database) return database
  mkdirSync(dirname(DATABASE_PATH), { recursive: true })
  database = new DatabaseSync(DATABASE_PATH)
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profiles (
      email TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      job_title TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      preferences_json TEXT NOT NULL DEFAULT '{"compactView":false}',
      password_hash TEXT,
      password_changed_at TEXT NOT NULL,
      session_version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      profile_email TEXT NOT NULL REFERENCES profiles(email) ON DELETE CASCADE,
      label TEXT NOT NULL,
      secret_hash TEXT NOT NULL UNIQUE,
      token_hint TEXT NOT NULL,
      scopes_json TEXT NOT NULL,
      workspace_ids_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT,
      last_used_at TEXT,
      revoked_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_api_keys_profile ON api_keys(profile_email);
    CREATE TABLE IF NOT EXISTS entra_homelab_key_grants (
      key_id TEXT PRIMARY KEY REFERENCES api_keys(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_active_label ON api_keys(profile_email, label) WHERE revoked_at IS NULL;
    CREATE TABLE IF NOT EXISTS revoked_sessions (
      jti TEXT PRIMARY KEY,
      profile_email TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS active_sessions (
      jti TEXT PRIMARY KEY,
      profile_email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_active_sessions_expiry ON active_sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_active_sessions_profile_seen ON active_sessions(profile_email, last_seen_at DESC);
    CREATE TABLE IF NOT EXISTS security_events (
      id TEXT PRIMARY KEY,
      occurred_at TEXT NOT NULL,
      event_type TEXT NOT NULL,
      profile_email TEXT,
      request_id TEXT,
      ip_hash TEXT,
      detail_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_security_events_time ON security_events(occurred_at DESC);
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS organization_memberships (
      organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      profile_email TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner','administrator','editor','reviewer','field_technician','viewer')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY(organization_id, profile_email)
    );
    CREATE INDEX IF NOT EXISTS idx_memberships_email ON organization_memberships(profile_email);
    CREATE TABLE IF NOT EXISTS synced_workspaces (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      encrypted_payload TEXT NOT NULL,
      checksum TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_synced_workspaces_org ON synced_workspaces(organization_id, updated_at DESC);
    CREATE TABLE IF NOT EXISTS workspace_sync_events (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES synced_workspaces(id) ON DELETE CASCADE,
      organization_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      detail_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_workspace_sync_events ON workspace_sync_events(workspace_id, occurred_at DESC);
    INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (1, datetime('now'));
    INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (2, datetime('now'));
    INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (3, datetime('now'));
    INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (4, datetime('now'));
    INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (5, datetime('now'));
  `)
  migrateLegacyStore(database)
  return database
}

function migrateLegacyStore(target: DatabaseSync): void {
  if (!existsSync(LEGACY_STATE_PATH)) return
  const migratedPath = `${LEGACY_STATE_PATH}.migrated`
  if (existsSync(migratedPath)) return
  let legacy: LegacyStore
  try {
    legacy = JSON.parse(readFileSync(LEGACY_STATE_PATH, 'utf8')) as LegacyStore
  } catch (error) {
    throw new Error(`Legacy profile store is corrupt; refusing to continue: ${error instanceof Error ? error.message : 'invalid JSON'}`)
  }
  target.exec('BEGIN IMMEDIATE')
  try {
    for (const [email, profile] of Object.entries(legacy.profiles ?? {})) {
      upsertProfileRow(target, email, profile.name, profile.jobTitle, profile.avatarUrl, normalizePreferences(profile.preferences), profile.passwordHash, profile.lastPasswordChangeAt)
    }
    target.exec('COMMIT')
    renameSync(LEGACY_STATE_PATH, migratedPath)
  } catch (error) {
    target.exec('ROLLBACK')
    throw error
  }
}

function normalizePreferences(value: unknown): UserPreferences {
  const candidate = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return { compactView: candidate.compactView === true }
}

function upsertProfileRow(target: DatabaseSync, email: string, name: string, jobTitle: string, avatarUrl: string, preferences: UserPreferences, passwordHash?: string, passwordChangedAt?: string): void {
  const now = new Date().toISOString()
  target.prepare(`
    INSERT INTO profiles(email,name,job_title,avatar_url,preferences_json,password_hash,password_changed_at,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(email) DO UPDATE SET
      name=excluded.name, job_title=excluded.job_title, avatar_url=excluded.avatar_url,
      preferences_json=excluded.preferences_json,
      password_hash=COALESCE(excluded.password_hash, profiles.password_hash),
      password_changed_at=excluded.password_changed_at, updated_at=excluded.updated_at
  `).run(email.toLowerCase(), name, jobTitle, avatarUrl, JSON.stringify(preferences), passwordHash ?? null, passwordChangedAt ?? now, now, now)
}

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
  const target = db()
  target.exec('BEGIN IMMEDIATE')
  try {
    target.prepare('DELETE FROM active_sessions WHERE expires_at <= ?').run(now)
    target.prepare('INSERT INTO active_sessions(jti,profile_email,created_at,last_seen_at,expires_at) VALUES(?,?,?,?,?)')
      .run(jti, normalizedEmail, now, now, expiresAt)
    target.prepare(`DELETE FROM active_sessions WHERE jti IN (
      SELECT jti FROM active_sessions WHERE profile_email=? ORDER BY last_seen_at DESC, created_at DESC LIMIT -1 OFFSET ?
    )`).run(normalizedEmail, MAX_ACTIVE_SESSIONS_PER_PROFILE)
    target.prepare(`DELETE FROM active_sessions WHERE jti IN (
      SELECT jti FROM active_sessions ORDER BY last_seen_at DESC, created_at DESC LIMIT -1 OFFSET ?
    )`).run(MAX_ACTIVE_SESSIONS)
    target.exec('COMMIT')
  } catch (error) {
    target.exec('ROLLBACK')
    throw error
  }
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
  const target = db()
  target.exec('BEGIN IMMEDIATE')
  try {
    target.prepare(`INSERT INTO api_keys(id,profile_email,label,secret_hash,token_hint,scopes_json,workspace_ids_json,created_at,expires_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(id, input.email.toLowerCase(), input.label, hashApiSecret(input.secret), input.tokenHint, JSON.stringify(input.scopes), JSON.stringify(input.workspaceIds), createdAt, input.expiresAt)
    if (input.canAccessHomelab && input.scopes.includes('homelab:read')) {
      target.prepare('INSERT INTO entra_homelab_key_grants(key_id) VALUES (?)').run(id)
    }
    target.exec('COMMIT')
  } catch (error) {
    target.exec('ROLLBACK')
    throw error
  }
  return apiKeysFor(input.email).find((key) => key.id === id)!
}

export function revokeApiKey(email: string, id: string): boolean {
  const result = db().prepare('UPDATE api_keys SET revoked_at=? WHERE id=? AND profile_email=? AND revoked_at IS NULL').run(new Date().toISOString(), id, email.toLowerCase())
  return result.changes > 0
}

export function rotateApiKey(input: { email: string; id: string; secret: string; tokenHint: string; canAccessHomelab?: boolean }): ApiKey | null {
  const target = db()
  target.exec('BEGIN IMMEDIATE')
  try {
    const old = target.prepare('SELECT * FROM api_keys WHERE id=? AND profile_email=? AND revoked_at IS NULL').get(input.id, input.email.toLowerCase()) as Record<string, string | null> | undefined
    if (!old) { target.exec('ROLLBACK'); return null }
    const protectedKey = (JSON.parse(String(old.scopes_json)) as ApiKeyScope[]).includes('homelab:read')
    if (protectedKey && !input.canAccessHomelab) { target.exec('ROLLBACK'); return null }
    const now = new Date().toISOString()
    const id = randomUUID()
    target.prepare('UPDATE api_keys SET revoked_at=? WHERE id=?').run(now, input.id)
    target.prepare(`INSERT INTO api_keys(id,profile_email,label,secret_hash,token_hint,scopes_json,workspace_ids_json,created_at,expires_at)
      VALUES(?,?,?,?,?,?,?,?,?)`).run(id, input.email.toLowerCase(), String(old.label), hashApiSecret(input.secret), input.tokenHint, String(old.scopes_json), String(old.workspace_ids_json), now, old.expires_at)
    if (protectedKey) target.prepare('INSERT INTO entra_homelab_key_grants(key_id) VALUES (?)').run(id)
    target.exec('COMMIT')
    return apiKeysFor(input.email).find((key) => key.id === id)!
  } catch (error) {
    target.exec('ROLLBACK')
    throw error
  }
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
  const target = db()
  const now = new Date()
  target.exec('BEGIN IMMEDIATE')
  try {
    target.prepare('DELETE FROM security_events WHERE occurred_at < ?').run(new Date(now.getTime() - SECURITY_EVENT_RETENTION_MS).toISOString())
    target.prepare('INSERT INTO security_events(id,occurred_at,event_type,profile_email,request_id,ip_hash,detail_json) VALUES(?,?,?,?,?,?,?)')
      .run(randomUUID(), now.toISOString(), eventType, profileEmail?.toLowerCase() ?? null, requestId ?? null, ipHash ?? null, JSON.stringify(detail))
    target.prepare(`DELETE FROM security_events WHERE id IN (
      SELECT id FROM security_events ORDER BY occurred_at DESC, id DESC LIMIT -1 OFFSET ?
    )`).run(MAX_SECURITY_EVENTS)
    target.exec('COMMIT')
  } catch (error) {
    target.exec('ROLLBACK')
    throw error
  }
}

export type SecurityEvent = { id: string; occurredAt: string; eventType: string; requestId: string | null; detail: Record<string, unknown> }

export function listSecurityEvents(email: string, limit = 50, offset = 0): SecurityEvent[] {
  return db().prepare('SELECT id,occurred_at,event_type,request_id,detail_json FROM security_events WHERE profile_email=? ORDER BY occurred_at DESC LIMIT ? OFFSET ?')
    .all(email.toLowerCase(), Math.min(100, Math.max(1, limit)), Math.max(0, offset)).map((row) => {
      const value = row as Record<string, string | null>
      return { id: String(value.id), occurredAt: String(value.occurred_at), eventType: String(value.event_type), requestId: value.request_id, detail: JSON.parse(String(value.detail_json)) }
    })
}

export function listSyncedWorkspaces(email: string): Omit<SyncedWorkspace, 'encryptedPayload'>[] {
  return db().prepare(`
    SELECT w.id,w.organization_id,w.name,w.version,w.checksum,w.updated_at,w.updated_by,m.role
    FROM synced_workspaces w
    JOIN organization_memberships m ON m.organization_id=w.organization_id
    WHERE m.profile_email=?
    ORDER BY w.updated_at DESC
  `).all(email.toLowerCase()).map((row) => syncedWorkspaceFromRow(row as Record<string, unknown>, false) as Omit<SyncedWorkspace, 'encryptedPayload'>)
}

export function getSyncedWorkspace(email: string, workspaceId: string): SyncedWorkspace | null {
  const row = db().prepare(`
    SELECT w.*,m.role FROM synced_workspaces w
    JOIN organization_memberships m ON m.organization_id=w.organization_id
    WHERE w.id=? AND m.profile_email=?
  `).get(workspaceId, email.toLowerCase()) as Record<string, unknown> | undefined
  return row ? syncedWorkspaceFromRow(row, true) as SyncedWorkspace : null
}

export function saveSyncedWorkspace(input: {
  email: string
  workspaceId: string
  name: string
  encryptedPayload: string
  checksum: string
  baseVersion: number
}): { status: 'created' | 'updated' | 'conflict' | 'forbidden'; workspace?: SyncedWorkspace; currentVersion?: number } {
  const target = db()
  const email = input.email.toLowerCase()
  target.exec('BEGIN IMMEDIATE')
  try {
    const existing = target.prepare(`
      SELECT w.*,m.role FROM synced_workspaces w
      LEFT JOIN organization_memberships m ON m.organization_id=w.organization_id AND m.profile_email=?
      WHERE w.id=?
    `).get(email, input.workspaceId) as Record<string, unknown> | undefined
    const now = new Date().toISOString()
    if (!existing) {
      const organizationId = randomUUID()
      target.prepare('INSERT INTO organizations(id,name,created_at,updated_at) VALUES(?,?,?,?)')
        .run(organizationId, `${input.name} workspace`, now, now)
      target.prepare('INSERT INTO organization_memberships(organization_id,profile_email,role,created_at,updated_at) VALUES(?,?,?,?,?)')
        .run(organizationId, email, 'owner', now, now)
      target.prepare('INSERT INTO synced_workspaces(id,organization_id,name,version,encrypted_payload,checksum,updated_at,updated_by) VALUES(?,?,?,?,?,?,?,?)')
        .run(input.workspaceId, organizationId, input.name, 1, input.encryptedPayload, input.checksum, now, email)
      target.prepare('INSERT INTO workspace_sync_events(id,workspace_id,organization_id,version,actor_email,action,occurred_at,detail_json) VALUES(?,?,?,?,?,?,?,?)')
        .run(randomUUID(), input.workspaceId, organizationId, 1, email, 'workspace.created', now, '{}')
      target.exec('COMMIT')
      return { status: 'created', workspace: getSyncedWorkspace(email, input.workspaceId)! }
    }
    const role = String(existing.role ?? '') as WorkspaceRole
    if (!['owner', 'administrator', 'editor'].includes(role)) {
      target.exec('ROLLBACK')
      return { status: 'forbidden' }
    }
    const currentVersion = Number(existing.version)
    if (input.baseVersion !== currentVersion) {
      target.exec('ROLLBACK')
      return { status: 'conflict', currentVersion }
    }
    const nextVersion = currentVersion + 1
    target.prepare('UPDATE synced_workspaces SET name=?,version=?,encrypted_payload=?,checksum=?,updated_at=?,updated_by=? WHERE id=?')
      .run(input.name, nextVersion, input.encryptedPayload, input.checksum, now, email, input.workspaceId)
    target.prepare('UPDATE organizations SET updated_at=? WHERE id=?').run(now, String(existing.organization_id))
    target.prepare('INSERT INTO workspace_sync_events(id,workspace_id,organization_id,version,actor_email,action,occurred_at,detail_json) VALUES(?,?,?,?,?,?,?,?)')
      .run(randomUUID(), input.workspaceId, String(existing.organization_id), nextVersion, email, 'workspace.updated', now, JSON.stringify({ previousVersion: currentVersion }))
    target.exec('COMMIT')
    return { status: 'updated', workspace: getSyncedWorkspace(email, input.workspaceId)! }
  } catch (error) {
    target.exec('ROLLBACK')
    throw error
  }
}

export function listWorkspaceSyncEvents(email: string, workspaceId: string, limit = 50) {
  if (!getSyncedWorkspace(email, workspaceId)) return null
  return db().prepare('SELECT id,version,actor_email,action,occurred_at,detail_json FROM workspace_sync_events WHERE workspace_id=? ORDER BY occurred_at DESC LIMIT ?')
    .all(workspaceId, Math.min(100, Math.max(1, limit))).map((row) => {
      const value = row as Record<string, string | number>
      return { id: String(value.id), version: Number(value.version), actorEmail: String(value.actor_email), action: String(value.action), occurredAt: String(value.occurred_at), detail: JSON.parse(String(value.detail_json)) as Record<string, unknown> }
    })
}

export type SetOrganizationMemberRoleResult = 'updated' | 'forbidden' | 'last_owner_required'

export function setOrganizationMemberRole(input: { actorEmail: string; organizationId: string; memberEmail: string; role: WorkspaceRole }): SetOrganizationMemberRoleResult {
  const target = db()
  const actorEmail = input.actorEmail.toLowerCase()
  const memberEmail = input.memberEmail.toLowerCase()
  target.exec('BEGIN IMMEDIATE')
  try {
    const actor = target.prepare('SELECT role FROM organization_memberships WHERE organization_id=? AND profile_email=?')
      .get(input.organizationId, actorEmail) as { role?: WorkspaceRole } | undefined
    const member = target.prepare('SELECT role FROM organization_memberships WHERE organization_id=? AND profile_email=?')
      .get(input.organizationId, memberEmail) as { role?: WorkspaceRole } | undefined
    if (!actor || !['owner', 'administrator'].includes(actor.role ?? 'viewer')) {
      target.exec('ROLLBACK')
      return 'forbidden'
    }
    if (actor.role === 'administrator' && (input.role === 'owner' || member?.role === 'owner')) {
      target.exec('ROLLBACK')
      return 'forbidden'
    }
    if (member?.role === 'owner' && input.role !== 'owner') {
      const count = target.prepare("SELECT COUNT(*) AS count FROM organization_memberships WHERE organization_id=? AND role='owner'")
        .get(input.organizationId) as { count?: number }
      if (Number(count.count ?? 0) <= 1) {
        target.exec('ROLLBACK')
        return 'last_owner_required'
      }
    }
    const now = new Date().toISOString()
    target.prepare(`INSERT INTO organization_memberships(organization_id,profile_email,role,created_at,updated_at) VALUES(?,?,?,?,?)
      ON CONFLICT(organization_id,profile_email) DO UPDATE SET role=excluded.role,updated_at=excluded.updated_at`)
      .run(input.organizationId, memberEmail, input.role, now, now)
    target.exec('COMMIT')
    return 'updated'
  } catch (error) {
    target.exec('ROLLBACK')
    throw error
  }
}

export function listOrganizationMembers(email: string, organizationId: string) {
  const membership = db().prepare('SELECT role FROM organization_memberships WHERE organization_id=? AND profile_email=?')
    .get(organizationId, email.toLowerCase()) as { role?: WorkspaceRole } | undefined
  if (!membership) return null
  return db().prepare('SELECT profile_email,role,created_at,updated_at FROM organization_memberships WHERE organization_id=? ORDER BY role,profile_email')
    .all(organizationId).map((row) => {
      const value = row as Record<string, string>
      return { email: value.profile_email, role: value.role as WorkspaceRole, createdAt: value.created_at, updatedAt: value.updated_at }
    })
}

function syncedWorkspaceFromRow(row: Record<string, unknown>, includePayload: boolean) {
  return {
    id: String(row.id), organizationId: String(row.organization_id), name: String(row.name), version: Number(row.version),
    ...(includePayload ? { encryptedPayload: String(row.encrypted_payload) } : {}), checksum: String(row.checksum),
    updatedAt: String(row.updated_at), updatedBy: String(row.updated_by), role: String(row.role) as WorkspaceRole,
  }
}

export function storageHealth(): { ready: boolean; driver: 'sqlite'; schemaVersion: number; path: string } {
  const row = db().prepare('SELECT MAX(version) AS version FROM schema_migrations').get() as { version: number }
  db().prepare('SELECT 1').get()
  return { ready: true, driver: 'sqlite', schemaVersion: row.version, path: DATABASE_PATH }
}

export async function backupStore(destination: string): Promise<{ destination: string; pages: number }> {
  const target = resolve(destination)
  if (existsSync(target)) throw new Error(`Backup destination already exists: ${target}`)
  mkdirSync(dirname(target), { recursive: true })
  db().exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`)
  verifyDatabaseFile(target)
  const pageCount = new DatabaseSync(target, { readOnly: true })
  let pages = 0
  try { pages = Number((pageCount.prepare('PRAGMA page_count').get() as { page_count?: number }).page_count ?? 0) }
  finally { pageCount.close() }
  return { destination: target, pages }
}

export function verifyDatabaseFile(path: string): void {
  const candidate = new DatabaseSync(resolve(path), { readOnly: true })
  try {
    const result = candidate.prepare('PRAGMA integrity_check').get() as { integrity_check?: string }
    if (result.integrity_check !== 'ok') throw new Error(`Database integrity check failed: ${result.integrity_check ?? 'unknown result'}`)
    const schema = candidate.prepare('SELECT MAX(version) AS version FROM schema_migrations').get() as { version?: number }
    if (!schema.version) throw new Error('Database does not contain an InfraBinder schema version')
  } finally {
    candidate.close()
  }
}

export function restoreStoreFromBackup(source: string): void {
  const backupPath = resolve(source)
  verifyDatabaseFile(backupPath)
  database?.close()
  database = undefined
  if (existsSync(DATABASE_PATH)) copyFileSync(DATABASE_PATH, `${DATABASE_PATH}.before-restore`)
  // A stopped SQLite process can still leave WAL/SHM sidecars behind. If they
  // survive the database replacement SQLite may replay post-backup writes into
  // the restored file on the next start.
  rmSync(`${DATABASE_PATH}-wal`, { force: true })
  rmSync(`${DATABASE_PATH}-shm`, { force: true })
  copyFileSync(backupPath, DATABASE_PATH)
  verifyDatabaseFile(DATABASE_PATH)
}

export function closeStoreForTests(): void {
  database?.close()
  database = undefined
}
