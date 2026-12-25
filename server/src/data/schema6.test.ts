import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

let stateDir: string

beforeEach(() => {
  stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-schema-'))
  process.env.STATE_DIR = stateDir
  vi.resetModules()
})

afterEach(async () => {
  const store = await import('./store.ts')
  store.closeStoreForTests()
  rmSync(stateDir, { recursive: true, force: true })
  delete process.env.STATE_DIR
})

// The synchronization tables exactly as schema 5 created them.
const SCHEMA_5 = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
  INSERT INTO schema_migrations VALUES (1,''),(2,''),(3,''),(4,''),(5,'');
  CREATE TABLE organizations (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
  CREATE TABLE organization_memberships (
    organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE, profile_email TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('owner','administrator','editor','reviewer','field_technician','viewer')),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(organization_id, profile_email));
  CREATE TABLE synced_workspaces (
    id TEXT PRIMARY KEY, organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE, name TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1, encrypted_payload TEXT NOT NULL, checksum TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL);
  CREATE TABLE workspace_sync_events (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES synced_workspaces(id) ON DELETE CASCADE, organization_id TEXT NOT NULL,
    version INTEGER NOT NULL, actor_email TEXT NOT NULL, action TEXT NOT NULL, occurred_at TEXT NOT NULL, detail_json TEXT NOT NULL DEFAULT '{}');
  INSERT INTO organizations VALUES ('org-a','ACME workspace','2026-01-01','2026-01-02'),('org-b','Old workspace','2026-02-01','2026-02-01');
  INSERT INTO organization_memberships VALUES
    ('org-a','second@example.com','owner','2026-01-02','2026-01-02'),
    ('org-a','creator@example.com','owner','2026-01-01','2026-01-01'),
    ('org-a','not-an-email','viewer','2026-01-03','2026-01-03'),
    ('org-b','old@example.com','owner','2026-02-01','2026-02-01');
  INSERT INTO synced_workspaces VALUES
    ('ws-acme','org-a','ACME',7,'cipher-v7','${'a'.repeat(64)}','2026-01-02','second@example.com'),
    ('ws-old','org-b','Old',1,'cipher-old','${'b'.repeat(64)}','2026-02-01','old@example.com');
  INSERT INTO workspace_sync_events VALUES
    ('event-1','ws-acme','org-a',1,'creator@example.com','workspace.created','2026-01-01','{}'),
    ('event-2','ws-acme','org-a',7,'second@example.com','workspace.updated','2026-01-02','{"previousVersion":6}');
`

function createSchema5Database() {
  const connection = new DatabaseSync(join(stateDir, 'infrabinder.sqlite'))
  try { connection.exec(SCHEMA_5) }
  finally { connection.close() }
}

it('upgrades synchronized workspaces from schema 5 without losing access, versions or history', async () => {
  createSchema5Database()
  const store = await import('./store.ts')
  expect(store.storageHealth().schemaVersion).toBe(6)

  for (const email of ['creator@example.com', 'second@example.com', 'not-an-email']) {
    expect(store.getSyncedWorkspace(email, 'ws-acme')).toMatchObject({ id: 'ws-acme', organizationId: 'org-a', version: 7, encryptedPayload: 'cipher-v7' })
  }
  expect(store.getSyncedWorkspace('creator@example.com', 'ws-acme')?.own).toBe(true)
  expect(store.getSyncedWorkspace('second@example.com', 'ws-acme')?.own).toBe(false)
  expect(store.getSyncedWorkspace('old@example.com', 'ws-old')?.own).toBe(true)
  expect(store.syncUsage('creator@example.com')).toEqual({ workspaces: 1, bytes: 9 })
  expect(store.listWorkspaceSyncEvents('creator@example.com', 'ws-acme')).toHaveLength(2)

  const update = { name: 'ACME', encryptedPayload: 'cipher-v8', checksum: 'c'.repeat(64), baseVersion: 7 }
  expect(store.saveSyncedWorkspace({ email: 'second@example.com', workspaceId: 'ws-acme', ...update })).toMatchObject({ status: 'updated', workspace: { version: 8 } })
  expect(store.saveSyncedWorkspace({ email: 'newcomer@example.com', workspaceId: 'ws-acme', ...update, baseVersion: 0 })).toMatchObject({ status: 'created', workspace: { version: 1 } })
  expect(store.getSyncedWorkspace('creator@example.com', 'ws-acme')).toMatchObject({ version: 8, organizationId: 'org-a' })
  expect(store.removeOrganizationMember({ actorEmail: 'creator@example.com', organizationId: 'org-a', memberEmail: 'not-an-email' })).toBe('removed')
}, 20_000)

it('can be opened again after the upgrade', async () => {
  createSchema5Database()
  const store = await import('./store.ts')
  store.storageHealth()
  store.closeStoreForTests()
  expect(store.listSyncedWorkspaces('old@example.com')).toHaveLength(1)
}, 20_000)

it('leaves a database untouched when the upgrade fails', async () => {
  createSchema5Database()
  const path = join(stateDir, 'infrabinder.sqlite')
  const connection = new DatabaseSync(path)
  connection.exec('CREATE VIEW gateway_settings AS SELECT 1')
  connection.exec('CREATE INDEX idx_organizations_creator ON organizations(name)')
  connection.exec('DROP TABLE workspace_sync_events; CREATE VIEW workspace_sync_events AS SELECT 1 AS id')
  connection.close()
  const store = await import('./store.ts')
  expect(() => store.storageHealth()).toThrow()
  const after = new DatabaseSync(path, { readOnly: true })
  try {
    expect(after.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()).toEqual({ version: 5 })
    expect(after.prepare('PRAGMA table_info(synced_workspaces)').all().map((column) => column.name)).not.toContain('workspace_key')
  } finally { after.close() }
}, 20_000)
