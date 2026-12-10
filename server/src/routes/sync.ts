import { Router } from 'express'
import { requireSession } from '../middleware.ts'
import { config } from '../config.ts'
import {
  getSyncedWorkspace,
  listSyncedWorkspaces,
  listOrganizationMembers,
  listWorkspaceSyncEvents,
  saveSyncedWorkspace,
  setOrganizationMemberRole,
  type WorkspaceRole,
} from '../data/store.ts'

export const syncRouter = Router()
const roles: WorkspaceRole[] = ['owner', 'administrator', 'editor', 'reviewer', 'field_technician', 'viewer']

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
  res.json({ workspaces: listSyncedWorkspaces(identity.email).filter((workspace) => workspace.id !== config.access.homelabWorkspaceId || identity.canAccessHomelab) })
})

syncRouter.get('/workspaces/:workspaceId', (req, res) => {
  const workspace = getSyncedWorkspace(req.identity!.email, req.params.workspaceId)
  if (!workspace) return res.status(404).json({ error: 'Workspace not found or not accessible', code: 'NOT_FOUND' })
  res.json({ workspace })
})

syncRouter.put('/workspaces/:workspaceId', (req, res) => {
  const { name, encryptedPayload, checksum, baseVersion } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim() || name.length > 160) return res.status(400).json({ error: 'A valid workspace name is required', code: 'INVALID_NAME' })
  if (typeof encryptedPayload !== 'string' || !encryptedPayload || encryptedPayload.length > 1_750_000) return res.status(400).json({ error: 'Encrypted workspace payload is invalid or too large', code: 'INVALID_PAYLOAD' })
  if (typeof checksum !== 'string' || !/^[a-f0-9]{64}$/i.test(checksum)) return res.status(400).json({ error: 'A SHA-256 payload checksum is required', code: 'INVALID_CHECKSUM' })
  if (!Number.isInteger(baseVersion) || baseVersion < 0) return res.status(400).json({ error: 'A non-negative base version is required', code: 'INVALID_VERSION' })

  const result = saveSyncedWorkspace({
    email: req.identity!.email,
    workspaceId: req.params.workspaceId,
    name: name.trim(),
    encryptedPayload,
    checksum: checksum.toLowerCase(),
    baseVersion,
  })
  if (result.status === 'conflict') return res.status(409).json({ error: 'Workspace changed on another device', code: 'VERSION_CONFLICT', currentVersion: result.currentVersion })
  if (result.status === 'forbidden') return res.status(403).json({ error: 'Your workspace role does not permit synchronization', code: 'FORBIDDEN' })
  res.status(result.status === 'created' ? 201 : 200).json({ workspace: result.workspace })
})

syncRouter.get('/workspaces/:workspaceId/events', (req, res) => {
  const events = listWorkspaceSyncEvents(req.identity!.email, req.params.workspaceId, Number(req.query.limit ?? 50))
  if (!events) return res.status(404).json({ error: 'Workspace not found or not accessible', code: 'NOT_FOUND' })
  res.json({ events })
})

syncRouter.put('/organizations/:organizationId/members/:memberEmail', (req, res) => {
  const role = req.body?.role as WorkspaceRole
  if (!roles.includes(role)) return res.status(400).json({ error: 'A valid organization role is required', code: 'INVALID_ROLE' })
  const result = setOrganizationMemberRole({
    actorEmail: req.identity!.email,
    organizationId: req.params.organizationId,
    memberEmail: req.params.memberEmail,
    role,
  })
  if (result === 'forbidden') return res.status(403).json({ error: 'Only organization owners may change owner memberships', code: 'FORBIDDEN' })
  if (result === 'last_owner_required') return res.status(409).json({ error: 'An organization must retain at least one owner', code: 'LAST_OWNER_REQUIRED' })
  res.json({ status: 'updated' })
})

syncRouter.get('/organizations/:organizationId/members', (req, res) => {
  const members = listOrganizationMembers(req.identity!.email, req.params.organizationId)
  if (!members) return res.status(404).json({ error: 'Organization not found or not accessible', code: 'NOT_FOUND' })
  res.json({ members })
})
