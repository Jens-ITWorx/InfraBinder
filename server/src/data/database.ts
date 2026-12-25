import 'dotenv/config'
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { UserPreferences, UserProfile } from './store.ts'

type LegacyProfile = UserProfile & { passwordHash?: string }
type LegacyStore = { profiles?: Record<string, LegacyProfile> }

export const STATE_DIR = resolve(process.env.STATE_DIR?.trim() || './data')
export const DATABASE_PATH = resolve(STATE_DIR, 'infrabinder.sqlite')
const LEGACY_STATE_PATH = resolve(STATE_DIR, 'app-state.json')
let database: DatabaseSync | undefined

const SCHEMA_5 = `
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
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
`

/**
 * Schema 6 only adds columns, tables and indexes. `synced_workspaces.id` stays
 * the internal key; `workspace_key` is the id the browser uses, which is unique
 * within one organization instead of across the whole gateway.
 */
const SCHEMA_6 = `
  CREATE TABLE IF NOT EXISTS synced_workspace_tombstones (
    profile_email TEXT NOT NULL,
    workspace_key TEXT NOT NULL,
    last_version INTEGER NOT NULL,
    removed_at TEXT NOT NULL,
    PRIMARY KEY(profile_email, workspace_key)
  );
  CREATE TABLE IF NOT EXISTS known_login_addresses (
    profile_email TEXT NOT NULL,
    address_hash TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    PRIMARY KEY(profile_email, address_hash)
  );
  CREATE TABLE IF NOT EXISTS entra_identities (
    tenant_id TEXT NOT NULL,
    object_id TEXT NOT NULL,
    email TEXT NOT NULL,
    bound_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    PRIMARY KEY(tenant_id, object_id),
    UNIQUE(tenant_id, email)
  );
  CREATE TABLE IF NOT EXISTS gateway_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  UPDATE synced_workspaces SET workspace_key=id WHERE workspace_key IS NULL;
  UPDATE organizations SET created_by=COALESCE(
    (SELECT actor_email FROM workspace_sync_events WHERE organization_id=organizations.id AND action='workspace.created' ORDER BY occurred_at LIMIT 1),
    (SELECT profile_email FROM organization_memberships WHERE organization_id=organizations.id AND role='owner' ORDER BY created_at LIMIT 1)
  ) WHERE created_by IS NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_synced_workspaces_key ON synced_workspaces(organization_id, workspace_key);
  CREATE INDEX IF NOT EXISTS idx_organizations_creator ON organizations(created_by);
  INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (6, datetime('now'));
`

export function db(): DatabaseSync {
  if (database) return database
  mkdirSync(STATE_DIR, { recursive: true })
  const opened = new DatabaseSync(DATABASE_PATH)
  try {
    opened.exec(SCHEMA_5)
    transaction(opened, migrateToSchema6)
    migrateLegacyStore(opened)
  } catch (error) {
    opened.close()
    throw error
  }
  database = opened
  return database
}

/** Closing checkpoints the write-ahead log, so the database file is complete on its own. */
export function closeStore(): void {
  database?.close()
  database = undefined
}

export function transaction<T>(target: DatabaseSync, work: (target: DatabaseSync) => T): T {
  target.exec('BEGIN IMMEDIATE')
  try {
    const result = work(target)
    target.exec('COMMIT')
    return result
  } catch (error) {
    // SQLite rolls back by itself on errors such as a full disk.
    if (target.isTransaction) target.exec('ROLLBACK')
    throw error
  }
}

function migrateToSchema6(target: DatabaseSync): void {
  addColumn(target, 'synced_workspaces', 'workspace_key')
  addColumn(target, 'organizations', 'created_by')
  target.exec(SCHEMA_6)
}

function addColumn(target: DatabaseSync, table: string, column: string): void {
  const columns = target.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
  if (!columns.some(({ name }) => name === column)) target.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT`)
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
  transaction(target, () => {
    for (const [email, profile] of Object.entries(legacy.profiles ?? {})) {
      upsertProfileRow(target, email, profile.name, profile.jobTitle, profile.avatarUrl, normalizePreferences(profile.preferences), profile.passwordHash, profile.lastPasswordChangeAt)
    }
  })
  renameSync(LEGACY_STATE_PATH, migratedPath)
}

export function normalizePreferences(value: unknown): UserPreferences {
  const candidate = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return { compactView: candidate.compactView === true }
}

export function upsertProfileRow(target: DatabaseSync, email: string, name: string, jobTitle: string, avatarUrl: string, preferences: UserPreferences, passwordHash?: string, passwordChangedAt?: string): void {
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
