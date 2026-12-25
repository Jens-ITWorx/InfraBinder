import { createHash } from 'node:crypto'
import { Router, type Request } from 'express'
import { requireSession } from '../middleware.ts'
import { canonicalAccountEmail, config } from '../config.ts'
import { rateLimit } from '../security.ts'
import {
  deleteSyncedWorkspace,
  getSyncedWorkspace,
  listSyncedWorkspaces,
  listOrganizationMembers,
  listWorkspaceSyncEvents,
  recordSecurityEvent,
  removeOrganizationMember,
  saveSyncedWorkspace,
  setOrganizationMemberRole,
  syncUsage,
  type WorkspaceRole,
} from '../data/store.ts'

export const syncRouter = Router()
const roles: WorkspaceRole[] = ['owner', 'administrator', 'editor', 'reviewer', 'field_technician', 'viewer']
const limitWrites = rateLimit({ namespace: 'sync-write', windowMs: 60_000, maxAttempts: config.sync.writesPerMinute, lockMs: 15_000, account: (req) => req.identity?.email ?? '' })

/** Workspace ids are only unique within an organization; `?organizationId=` picks a specific copy, or `own`. */
function selectedOrganization(req: Request): string | undefined {
  const value = req.query.organizationId
  return typeof value === 'string' && value ? value : undefined
}

/** Simulated accounts never proved an address, so they do not learn which addresses belong together either. */
function memberAccount(req: Request, email: string): string {
  const normalized = email.trim().toLowerCase()
  return req.identity!.provider === 'entra-demo' ? normalized : canonicalAccountEmail(normalized)
}

syncRouter.use(requireSession)
syncRouter.param('workspaceId', (req, res, next, id: string) => {
  if (id === config.access.homelabWorkspaceId && !req.identity?.canAccessHomelab) {
    res.status(403).json({ error: 'Homelab entitlement required', code: 'FORBIDDEN' })
    return
  }
  next()
})

syncRouter.get('/workspaces', (req, res) => {
  const identity = req.identity!
  const { maxWorkspaces, maxBytes } = config.sync
  res.json({
    workspaces: listSyncedWorkspaces(identity.email).filter((workspace) => workspace.id !== config.access.homelabWorkspaceId || identity.canAccessHomelab),
    quota: { ...syncUsage(identity.email), maxWorkspaces, maxBytes },
  })
})

syncRouter.get('/workspaces/:workspaceId', (req, res) => {
  const workspace = getSyncedWorkspace(req.identity!.email, req.params.workspaceId, selectedOrganization(req))
  if (!workspace) return res.status(404).json({ error: 'Workspace not found or not accessible', code: 'NOT_FOUND' })
  res.json({ workspace })
})

syncRouter.put('/workspaces/:workspaceId', limitWrites, (req, res) => {
  const { name, encryptedPayload, checksum, baseVersion } = req.body ?? {}
  if (req.params.workspaceId.length > 200) return res.status(400).json({ error: 'The workspace id is too long', code: 'INVALID_WORKSPACE_ID' })
  if (typeof name !== 'string' || !name.trim() || name.length > 160) return res.status(400).json({ error: 'A valid workspace name is required', code: 'INVALID_NAME' })
  if (typeof encryptedPayload !== 'string' || !encryptedPayload || encryptedPayload.length > 1_750_000) return res.status(400).json({ error: 'Encrypted workspace payload is invalid or too large', code: 'INVALID_PAYLOAD' })
  if (typeof checksum !== 'string' || !/^[a-f0-9]{64}$/i.test(checksum)) return res.status(400).json({ error: 'A SHA-256 payload checksum is required', code: 'INVALID_CHECKSUM' })
  if (createHash('sha256').update(encryptedPayload).digest('hex') !== checksum.toLowerCase()) return res.status(400).json({ error: 'The payload was damaged on the way: its checksum does not match. Upload it again.', code: 'CHECKSUM_MISMATCH' })
  if (!Number.isInteger(baseVersion) || baseVersion < 0) return res.status(400).json({ error: 'A non-negative base version is required', code: 'INVALID_VERSION' })

  const { maxWorkspaces, maxBytes } = config.sync
  const result = saveSyncedWorkspace({
    email: req.identity!.email,
    workspaceId: req.params.workspaceId,
    organizationId: selectedOrganization(req),
    name: name.trim(),
    encryptedPayload,
    checksum: checksum.toLowerCase(),
    baseVersion,
    limits: { maxWorkspaces, maxBytes },
  })
  switch (result.status) {
    case 'conflict': return res.status(409).json({ error: 'Workspace changed on another device', code: 'VERSION_CONFLICT', currentVersion: result.currentVersion })
    case 'forbidden': return res.status(403).json({ error: 'Your workspace role does not permit synchronization', code: 'FORBIDDEN' })
    case 'not_found': return res.status(404).json({ error: 'The synchronized copy no longer exists. Refresh the status before uploading again.', code: 'NOT_FOUND' })
    case 'workspace_quota': return res.status(403).json({ error: `This account already stores the maximum of ${maxWorkspaces} synchronized workspaces. Delete one first.`, code: 'WORKSPACE_QUOTA_EXCEEDED', limit: maxWorkspaces })
    case 'storage_quota': return res.status(403).json({ error: `This upload exceeds the synchronization storage limit of ${Math.round(maxBytes / 104_857.6) / 10} MB for the account that owns the copy.`, code: 'STORAGE_QUOTA_EXCEEDED', limit: maxBytes })
    default: return res.status(result.status === 'created' ? 201 : 200).json({ workspace: result.workspace })
  }
})

syncRouter.delete('/workspaces/:workspaceId', limitWrites, (req, res) => {
  const result = deleteSyncedWorkspace(req.identity!.email, req.params.workspaceId, selectedOrganization(req))
  if (result.status === 'not_found') return res.status(404).json({ error: 'Workspace not found or not accessible', code: 'NOT_FOUND' })
  if (result.status === 'forbidden') return res.status(403).json({ error: 'Only an owner can delete the synchronized copy', code: 'FORBIDDEN' })
  recordSecurityEvent('workspace_sync.deleted', req.identity!.email, { workspaceId: req.params.workspaceId, organizationId: result.organizationId }, req.requestId)
  res.json({ status: 'deleted' })
})

syncRouter.get('/workspaces/:workspaceId/events', (req, res) => {
  const events = listWorkspaceSyncEvents(req.identity!.email, req.params.workspaceId, Number(req.query.limit ?? 50) || 50, selectedOrganization(req))
  if (!events) return res.status(404).json({ error: 'Workspace not found or not accessible', code: 'NOT_FOUND' })
  res.json({ events })
})

syncRouter.put('/organizations/:organizationId/members/:memberEmail', limitWrites, (req, res) => {
  const role = req.body?.role as WorkspaceRole
  const memberEmail = memberAccount(req, req.params.memberEmail)
  if (memberEmail.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(memberEmail)) return res.status(400).json({ error: 'A valid member email address is required', code: 'INVALID_EMAIL' })
  if (!roles.includes(role)) return res.status(400).json({ error: 'A valid organization role is required', code: 'INVALID_ROLE' })
  const result = setOrganizationMemberRole({ actorEmail: req.identity!.email, organizationId: req.params.organizationId, memberEmail, role })
  if (result === 'forbidden') return res.status(403).json({ error: 'Only organization owners may change owner memberships', code: 'FORBIDDEN' })
  if (result === 'last_owner_required') return res.status(409).json({ error: 'An organization must retain at least one owner', code: 'LAST_OWNER_REQUIRED' })
  if (result === 'member_limit') return res.status(409).json({ error: 'This workspace has reached its maximum number of members', code: 'MEMBER_LIMIT_REACHED' })
  res.json({ status: 'updated' })
})

// No address validation here: older databases can contain invalid addresses, and those must be removable.
syncRouter.delete('/organizations/:organizationId/members/:memberEmail', limitWrites, (req, res) => {
  const { organizationId } = req.params
  const identity = req.identity!
  const listed = listOrganizationMembers(identity.email, organizationId)?.some((member) => member.email === req.params.memberEmail.toLowerCase())
  const memberEmail = listed ? req.params.memberEmail : memberAccount(req, req.params.memberEmail)
  const result = removeOrganizationMember({ actorEmail: identity.email, organizationId, memberEmail })
  if (result === 'forbidden') return res.status(403).json({ error: 'Only organization owners and administrators may remove members, and only owners may remove an owner', code: 'FORBIDDEN' })
  if (result === 'not_found') return res.status(404).json({ error: 'This account is not a member', code: 'MEMBER_NOT_FOUND' })
  if (result === 'last_owner_required') return res.status(409).json({ error: 'An organization must retain at least one owner', code: 'LAST_OWNER_REQUIRED' })
  recordSecurityEvent('workspace_sync.member_removed', identity.email, { organizationId, left: memberEmail.toLowerCase() === identity.email }, req.requestId)
  res.json({ status: 'removed' })
})

syncRouter.get('/organizations/:organizationId/members', (req, res) => {
  const members = listOrganizationMembers(req.identity!.email, req.params.organizationId)
  if (!members) return res.status(404).json({ error: 'Organization not found or not accessible', code: 'NOT_FOUND' })
  res.json({ members })
})
