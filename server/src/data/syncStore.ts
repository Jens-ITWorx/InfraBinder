import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { db, transaction } from './database.ts'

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
  /** True for the copy this account created itself, false for one shared by somebody else. */
  own: boolean
}

export type SyncLimits = { maxWorkspaces: number; maxBytes: number }
export type SyncUsage = { workspaces: number; bytes: number }

/** Selects the copy this account created itself instead of a specific organization. */
export const OWN_COPY = 'own'
const MAX_ORGANIZATION_MEMBERS = 100
const MAX_EVENTS_PER_WORKSPACE = 200
const MAX_TOMBSTONES_PER_PROFILE = 500
const WRITER_ROLES: WorkspaceRole[] = ['owner', 'administrator', 'editor']

type WorkspaceRow = {
  storageId: string
  workspace: Omit<SyncedWorkspace, 'encryptedPayload'>
  createdBy: string
  bytes: number
}

/**
 * Everything this account can open. Two organizations may both hold a
 * `ws-acme`, so for each workspace id the preferred copy comes first: the one
 * the account created itself, otherwise the one it has had access to longest.
 * A later invitation can therefore never replace the copy a browser already uses.
 */
function accessibleWorkspaces(email: string, workspaceId?: string): WorkspaceRow[] {
  return db().prepare(`
    SELECT * FROM (
      SELECT w.id,w.workspace_key,w.organization_id,w.name,w.version,w.checksum,w.updated_at,w.updated_by,
        octet_length(w.encrypted_payload) AS bytes,m.role,o.created_by,
        (o.created_by IS m.profile_email AND m.role='owner') AS own,
        ROW_NUMBER() OVER (
          PARTITION BY w.workspace_key
          ORDER BY (o.created_by IS m.profile_email AND m.role='owner') DESC,m.created_at,w.organization_id
        ) AS preference
      FROM synced_workspaces w
      JOIN organizations o ON o.id=w.organization_id
      JOIN organization_memberships m ON m.organization_id=w.organization_id
      WHERE m.profile_email=? AND (? IS NULL OR w.workspace_key=?)
    ) ORDER BY preference,updated_at DESC
  `).all(email.toLowerCase(), workspaceId ?? null, workspaceId ?? null).map((row) => {
    const value = row as Record<string, string | number>
    return {
      storageId: String(value.id),
      createdBy: String(value.created_by ?? ''),
      bytes: Number(value.bytes),
      workspace: {
        id: String(value.workspace_key), organizationId: String(value.organization_id), name: String(value.name), version: Number(value.version),
        checksum: String(value.checksum), updatedAt: String(value.updated_at), updatedBy: String(value.updated_by),
        role: String(value.role) as WorkspaceRole, own: Number(value.own) === 1,
      },
    }
  })
}

function findWorkspace(email: string, workspaceId: string, organizationId?: string): WorkspaceRow | undefined {
  return accessibleWorkspaces(email, workspaceId).find(({ workspace }) =>
    organizationId === undefined || (organizationId === OWN_COPY ? workspace.own : workspace.organizationId === organizationId))
}

function withPayload(row: WorkspaceRow): SyncedWorkspace {
  const { encrypted_payload } = db().prepare('SELECT encrypted_payload FROM synced_workspaces WHERE id=?').get(row.storageId) as { encrypted_payload: string }
  return { ...row.workspace, encryptedPayload: encrypted_payload }
}

export function listSyncedWorkspaces(email: string): Omit<SyncedWorkspace, 'encryptedPayload'>[] {
  return accessibleWorkspaces(email).map(({ workspace }) => workspace)
}

export function getSyncedWorkspace(email: string, workspaceId: string, organizationId?: string): SyncedWorkspace | null {
  const row = findWorkspace(email, workspaceId, organizationId)
  return row ? withPayload(row) : null
}

/** Storage counts for the account that created a copy, whoever uploads to it afterwards. */
export function syncUsage(email: string): SyncUsage {
  const row = db().prepare(`
    SELECT COUNT(*) AS workspaces,COALESCE(SUM(octet_length(w.encrypted_payload)),0) AS bytes
    FROM synced_workspaces w JOIN organizations o ON o.id=w.organization_id WHERE o.created_by=?
  `).get(email.toLowerCase()) as { workspaces: number; bytes: number }
  return { workspaces: Number(row.workspaces), bytes: Number(row.bytes) }
}

export type SaveSyncedWorkspaceResult = {
  status: 'created' | 'updated' | 'conflict' | 'forbidden' | 'not_found' | 'workspace_quota' | 'storage_quota'
  workspace?: SyncedWorkspace
  currentVersion?: number
}

export function saveSyncedWorkspace(input: {
  email: string
  workspaceId: string
  organizationId?: string
  name: string
  encryptedPayload: string
  checksum: string
  baseVersion: number
  limits?: SyncLimits
}): SaveSyncedWorkspaceResult {
  const email = input.email.toLowerCase()
  const limits = input.limits ?? { maxWorkspaces: Infinity, maxBytes: Infinity }
  const bytes = Buffer.byteLength(input.encryptedPayload)
  return transaction(db(), (target) => {
    const now = new Date().toISOString()
    const existing = findWorkspace(email, input.workspaceId, input.organizationId)
    if (!existing) {
      if (input.baseVersion > 0 || (input.organizationId !== undefined && input.organizationId !== OWN_COPY)) return { status: 'not_found' }
      const usage = syncUsage(email)
      if (usage.workspaces >= limits.maxWorkspaces) return { status: 'workspace_quota' }
      if (usage.bytes + bytes > limits.maxBytes) return { status: 'storage_quota' }
      const organizationId = randomUUID()
      const storageId = randomUUID()
      const version = nextFirstVersion(target, email, input.workspaceId)
      target.prepare('INSERT INTO organizations(id,name,created_by,created_at,updated_at) VALUES(?,?,?,?,?)')
        .run(organizationId, `${input.name} workspace`, email, now, now)
      target.prepare('INSERT INTO organization_memberships(organization_id,profile_email,role,created_at,updated_at) VALUES(?,?,?,?,?)')
        .run(organizationId, email, 'owner', now, now)
      target.prepare('INSERT INTO synced_workspaces(id,workspace_key,organization_id,name,version,encrypted_payload,checksum,updated_at,updated_by) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(storageId, input.workspaceId, organizationId, input.name, version, input.encryptedPayload, input.checksum, now, email)
      recordSyncEvent(target, { storageId, organizationId, version, email, action: 'workspace.created', now })
      return { status: 'created', workspace: withPayload(findWorkspace(email, input.workspaceId, organizationId)!) }
    }

    const { version: currentVersion, organizationId, role } = existing.workspace
    if (!WRITER_ROLES.includes(role)) return { status: 'forbidden' }
    if (input.baseVersion !== currentVersion) return { status: 'conflict', currentVersion }
    // An account that is already over a lowered quota can still upload a smaller copy.
    const growth = bytes - existing.bytes
    if (growth > 0 && syncUsage(existing.createdBy).bytes + growth > limits.maxBytes) return { status: 'storage_quota' }
    const version = currentVersion + 1
    target.prepare('UPDATE synced_workspaces SET name=?,version=?,encrypted_payload=?,checksum=?,updated_at=?,updated_by=? WHERE id=?')
      .run(input.name, version, input.encryptedPayload, input.checksum, now, email, existing.storageId)
    target.prepare('UPDATE organizations SET updated_at=? WHERE id=?').run(now, organizationId)
    recordSyncEvent(target, { storageId: existing.storageId, organizationId, version, email, action: 'workspace.updated', now, detail: { previousVersion: currentVersion } })
    return { status: 'updated', workspace: withPayload(findWorkspace(email, input.workspaceId, organizationId)!) }
  })
}

export function deleteSyncedWorkspace(email: string, workspaceId: string, organizationId?: string): { status: 'deleted'; organizationId: string } | { status: 'forbidden' } | { status: 'not_found' } {
  return transaction(db(), (target) => {
    const existing = findWorkspace(email, workspaceId, organizationId)
    if (!existing) return { status: 'not_found' }
    if (existing.workspace.role !== 'owner') return { status: 'forbidden' }
    const organization = existing.workspace.organizationId
    const members = target.prepare('SELECT profile_email FROM organization_memberships WHERE organization_id=?').all(organization) as { profile_email: string }[]
    for (const member of members) rememberLastVersion(target, member.profile_email, workspaceId, existing.workspace.version)
    target.prepare('DELETE FROM synced_workspaces WHERE id=?').run(existing.storageId)
    target.prepare('DELETE FROM organizations WHERE id=? AND NOT EXISTS (SELECT 1 FROM synced_workspaces WHERE organization_id=?)').run(organization, organization)
    return { status: 'deleted', organizationId: organization }
  })
}

/**
 * Browsers only compare version numbers. A new copy must therefore never start
 * at a version some browser of this account already accepted for the same
 * workspace id, or that browser would overwrite it without a conflict.
 */
function nextFirstVersion(target: DatabaseSync, email: string, workspaceId: string): number {
  const tombstone = target.prepare('SELECT last_version FROM synced_workspace_tombstones WHERE profile_email=? AND workspace_key=?')
    .get(email, workspaceId) as { last_version?: number } | undefined
  return Math.max(tombstone?.last_version ?? 0, ...accessibleWorkspaces(email, workspaceId).map(({ workspace }) => workspace.version)) + 1
}

function rememberLastVersion(target: DatabaseSync, email: string, workspaceId: string, version: number): void {
  target.prepare(`INSERT INTO synced_workspace_tombstones(profile_email,workspace_key,last_version,removed_at) VALUES(?,?,?,?)
    ON CONFLICT(profile_email,workspace_key) DO UPDATE SET last_version=MAX(last_version,excluded.last_version),removed_at=excluded.removed_at`)
    .run(email, workspaceId, version, new Date().toISOString())
  target.prepare(`DELETE FROM synced_workspace_tombstones WHERE profile_email=? AND workspace_key NOT IN (
    SELECT workspace_key FROM synced_workspace_tombstones WHERE profile_email=? ORDER BY removed_at DESC LIMIT ?
  )`).run(email, email, MAX_TOMBSTONES_PER_PROFILE)
}

function recordSyncEvent(target: DatabaseSync, event: { storageId: string; organizationId: string; version: number; email: string; action: string; now: string; detail?: Record<string, unknown> }): void {
  target.prepare('INSERT INTO workspace_sync_events(id,workspace_id,organization_id,version,actor_email,action,occurred_at,detail_json) VALUES(?,?,?,?,?,?,?,?)')
    .run(randomUUID(), event.storageId, event.organizationId, event.version, event.email, event.action, event.now, JSON.stringify(event.detail ?? {}))
  target.prepare(`DELETE FROM workspace_sync_events WHERE workspace_id=? AND id NOT IN (
    SELECT id FROM workspace_sync_events WHERE workspace_id=? ORDER BY version DESC LIMIT ?
  )`).run(event.storageId, event.storageId, MAX_EVENTS_PER_WORKSPACE)
}

export function listWorkspaceSyncEvents(email: string, workspaceId: string, limit = 50, organizationId?: string) {
  const workspace = findWorkspace(email, workspaceId, organizationId)
  if (!workspace) return null
  return db().prepare('SELECT id,version,actor_email,action,occurred_at,detail_json FROM workspace_sync_events WHERE workspace_id=? ORDER BY occurred_at DESC,version DESC LIMIT ?')
    .all(workspace.storageId, Math.min(100, Math.max(1, limit))).map((row) => {
      const value = row as Record<string, string | number>
      return { id: String(value.id), version: Number(value.version), actorEmail: String(value.actor_email), action: String(value.action), occurredAt: String(value.occurred_at), detail: JSON.parse(String(value.detail_json)) as Record<string, unknown> }
    })
}

function roleOf(target: DatabaseSync, organizationId: string, email: string): WorkspaceRole | undefined {
  const row = target.prepare('SELECT role FROM organization_memberships WHERE organization_id=? AND profile_email=?').get(organizationId, email) as { role: WorkspaceRole } | undefined
  return row?.role
}

function countMembers(target: DatabaseSync, organizationId: string, role?: WorkspaceRole): number {
  const row = target.prepare('SELECT COUNT(*) AS count FROM organization_memberships WHERE organization_id=? AND (? IS NULL OR role=?)')
    .get(organizationId, role ?? null, role ?? null) as { count: number }
  return Number(row.count)
}

export type SetOrganizationMemberRoleResult = 'updated' | 'forbidden' | 'last_owner_required' | 'member_limit'

export function setOrganizationMemberRole(input: { actorEmail: string; organizationId: string; memberEmail: string; role: WorkspaceRole }): SetOrganizationMemberRoleResult {
  const memberEmail = input.memberEmail.toLowerCase()
  return transaction(db(), (target) => {
    const actorRole = roleOf(target, input.organizationId, input.actorEmail.toLowerCase())
    const memberRole = roleOf(target, input.organizationId, memberEmail)
    if (actorRole !== 'owner' && actorRole !== 'administrator') return 'forbidden'
    if (actorRole === 'administrator' && (input.role === 'owner' || memberRole === 'owner')) return 'forbidden'
    if (memberRole === 'owner' && input.role !== 'owner' && countMembers(target, input.organizationId, 'owner') <= 1) return 'last_owner_required'
    if (!memberRole && countMembers(target, input.organizationId) >= MAX_ORGANIZATION_MEMBERS) return 'member_limit'
    const now = new Date().toISOString()
    target.prepare(`INSERT INTO organization_memberships(organization_id,profile_email,role,created_at,updated_at) VALUES(?,?,?,?,?)
      ON CONFLICT(organization_id,profile_email) DO UPDATE SET role=excluded.role,updated_at=excluded.updated_at`)
      .run(input.organizationId, memberEmail, input.role, now, now)
    return 'updated'
  })
}

export type RemoveOrganizationMemberResult = 'removed' | 'forbidden' | 'not_found' | 'last_owner_required'

/** Owners and administrators remove members; anyone may leave by removing themselves. */
export function removeOrganizationMember(input: { actorEmail: string; organizationId: string; memberEmail: string }): RemoveOrganizationMemberResult {
  const actorEmail = input.actorEmail.toLowerCase()
  const memberEmail = input.memberEmail.toLowerCase()
  return transaction(db(), (target) => {
    const actorRole = roleOf(target, input.organizationId, actorEmail)
    if (!actorRole) return 'forbidden'
    if (actorEmail !== memberEmail && actorRole !== 'owner' && actorRole !== 'administrator') return 'forbidden'
    const memberRole = roleOf(target, input.organizationId, memberEmail)
    if (!memberRole) return 'not_found'
    if (memberRole === 'owner' && actorRole !== 'owner') return 'forbidden'
    if (memberRole === 'owner' && countMembers(target, input.organizationId, 'owner') <= 1) return 'last_owner_required'
    const workspaces = target.prepare('SELECT workspace_key,version FROM synced_workspaces WHERE organization_id=?').all(input.organizationId) as { workspace_key: string; version: number }[]
    for (const workspace of workspaces) rememberLastVersion(target, memberEmail, workspace.workspace_key, workspace.version)
    target.prepare('DELETE FROM organization_memberships WHERE organization_id=? AND profile_email=?').run(input.organizationId, memberEmail)
    return 'removed'
  })
}

export function listOrganizationMembers(email: string, organizationId: string) {
  if (!roleOf(db(), organizationId, email.toLowerCase())) return null
  return db().prepare('SELECT profile_email,role,created_at,updated_at FROM organization_memberships WHERE organization_id=? ORDER BY role,profile_email')
    .all(organizationId).map((row) => {
      const value = row as Record<string, string>
      return { email: value.profile_email, role: value.role as WorkspaceRole, createdAt: value.created_at, updatedAt: value.updated_at }
    })
}
