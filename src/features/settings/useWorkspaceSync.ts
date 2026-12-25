import { useCallback, useEffect, useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import {
  AuthError,
  deleteSyncedWorkspace,
  fetchOrganizationMembers,
  fetchSyncedWorkspaces,
  fetchWorkspaceSyncEvents,
  removeOrganizationMember,
  setOrganizationMemberRole,
  type SyncedWorkspace,
  type SyncedWorkspaceEntry,
  type SyncQuota,
} from '../../auth/authClient'
import type { BackupPayload } from '../../lib/importExport'
import { loadSyncBase, saveSyncBase, type SyncBase } from '../../lib/syncBase'
import { pullEncryptedWorkspace, pushEncryptedWorkspace } from '../../lib/workspaceSync'
import { applyRemoteWorkspace, type RemoteWorkspaceResult } from '../../lib/workspaceSyncMerge'

export type SyncRole = SyncedWorkspace['role']
type Member = { email: string; role: SyncRole }
type SyncEvent = { id: string; version: number; actorEmail: string; occurredAt: string }
type PendingPull = { entry: SyncedWorkspaceEntry; payload: BackupPayload; version: number; base: SyncBase; summary: RemoteWorkspaceResult['summary'] }

const uploadRoles: SyncRole[] = ['owner', 'administrator', 'editor']

export function describeSyncError(error: unknown) {
  if (!(error instanceof AuthError)) return error instanceof Error ? error.message : 'Synchronization failed.'
  if (error.code === 'VERSION_CONFLICT') return 'Someone else uploaded a newer version. Pull it first; your own changes are kept.'
  if (error.code === 'WORKSPACE_QUOTA_EXCEEDED') return 'Your account has reached the number of workspaces that this gateway allows.'
  if (error.code === 'STORAGE_QUOTA_EXCEEDED') return 'Your account has used all the storage that this gateway allows.'
  if (error.code === 'LAST_OWNER_REQUIRED') return 'A workspace needs at least one owner. Make someone else owner first.'
  if (error.status === 429) return `Too many requests. Try again in ${error.retryAfter ?? 60} seconds.`
  return error.message
}

export function useWorkspaceSync({ workspace, data, email, onApply }: {
  workspace: Workspace
  data: LocalFirstData
  email: string
  onApply: (data: LocalFirstData, workspaceId: string) => Promise<void>
}) {
  const [entries, setEntries] = useState<SyncedWorkspaceEntry[]>([])
  const [quota, setQuota] = useState<SyncQuota | null>(null)
  const [chosenOrganization, setChosenOrganization] = useState('')
  const [base, setBase] = useState<SyncBase>({ version: 0 })
  const [members, setMembers] = useState<Member[]>([])
  const [events, setEvents] = useState<SyncEvent[]>([])
  const [status, setStatus] = useState('Checking encrypted workspace storage…')
  const [busy, setBusy] = useState(false)
  const [pendingPull, setPendingPull] = useState<PendingPull | null>(null)

  const copies = entries.filter((item) => item.id === workspace.id)
  const remote = copies.find((item) => item.organizationId === chosenOrganization) ?? copies.find((item) => item.own) ?? copies[0]
  const elsewhere = entries.filter((item) => !data.workspaces.some((local) => local.id === item.id))
  const organizationId = remote?.organizationId ?? ''
  const remoteVersion = remote?.version ?? 0
  const needsPull = remoteVersion > 0 && remoteVersion !== base.version
  const mayUpload = !remote || uploadRoles.includes(remote.role)

  const run = async (job: () => Promise<string | void>) => {
    setBusy(true)
    try {
      const message = await job()
      if (message) setStatus(message)
    } catch (error) {
      setStatus(describeSyncError(error))
    } finally {
      setBusy(false)
    }
  }

  const loadEntries = useCallback(async () => {
    const result = await fetchSyncedWorkspaces()
    setEntries(result.workspaces)
    setQuota(result.quota ?? null)
    return result.workspaces
  }, [])

  const refresh = useCallback(async () => {
    setBusy(true)
    try {
      const found = await loadEntries()
      setStatus(found.some((item) => item.id === workspace.id) ? 'Encrypted server copy available.' : 'No encrypted server copy of this workspace exists yet.')
    } catch (error) {
      setStatus(error instanceof AuthError && error.status < 500 ? describeSyncError(error) : 'Central storage is unavailable. Local work remains available.')
    } finally {
      setBusy(false)
    }
  }, [loadEntries, workspace.id])

  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    let cancelled = false
    setMembers([])
    setEvents([])
    setBase({ version: 0 })
    if (!organizationId) return
    void loadSyncBase(organizationId, workspace.id, email).then((loaded) => { if (!cancelled) setBase(loaded) })
    void Promise.all([fetchOrganizationMembers(organizationId), fetchWorkspaceSyncEvents(workspace.id, organizationId)])
      .then(([memberResult, eventResult]) => {
        if (cancelled) return
        setMembers(memberResult.members)
        setEvents(eventResult.events.slice(0, 5))
      })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [organizationId, workspace.id, remoteVersion, email])

  const remember = async (organization: string, workspaceId: string, next: SyncBase) => {
    await saveSyncBase(organization, workspaceId, next)
    if (workspaceId === workspace.id) setBase(next)
  }

  return {
    state: { base, busy, copies, elsewhere, events, mayUpload, members, needsPull, pendingPull, quota, remote, status },
    actions: {
      refresh,
      chooseCopy: setChosenOrganization,
      cancelPull: () => setPendingPull(null),
      push: (passphrase: string) => run(async () => {
        if (needsPull || pendingPull) return
        // The list may have failed to load, or a colleague may have uploaded since.
        if (!remote && (await loadEntries()).some((item) => item.id === workspace.id)) {
          return 'A server copy of this workspace exists already. Pull it first; your own changes are kept.'
        }
        const saved = await pushEncryptedWorkspace({ workspace, data, passphrase, organizationId: organizationId || 'own', baseVersion: remote ? base.version : 0 })
        await remember(saved.workspace.organizationId, workspace.id, { version: saved.workspace.version, data: saved.data })
        await loadEntries()
        return `Encrypted workspace synchronized as version ${saved.workspace.version}.`
      }),
      preparePull: (entry: SyncedWorkspaceEntry, passphrase: string) => run(async () => {
        const pulled = await pullEncryptedWorkspace(entry.id, entry.organizationId, passphrase)
        const known = await loadSyncBase(entry.organizationId, entry.id, email)
        setPendingPull({
          entry,
          payload: pulled.payload,
          version: pulled.workspace.version,
          base: known,
          summary: applyRemoteWorkspace(data, pulled.payload, known.data).summary,
        })
        return `Remote version ${pulled.workspace.version} decrypted and verified. Review before applying.`
      }),
      applyPull: () => run(async () => {
        if (!pendingPull) return
        const { entry, payload, version, base: known } = pendingPull
        await onApply(applyRemoteWorkspace(data, payload, known.data).data, entry.id)
        await remember(entry.organizationId, entry.id, { version, data: payload.data })
        setPendingPull(null)
        return `Remote version ${version} applied.`
      }),
      deleteCopy: () => run(async () => {
        if (!remote) return
        await deleteSyncedWorkspace(remote.id, remote.organizationId)
        await remember(remote.organizationId, remote.id, { version: 0 })
        await loadEntries()
        return 'The server copy was deleted. The workspace in this browser is unchanged.'
      }),
      saveMember: (member: string, role: SyncRole) => run(async () => {
        await setOrganizationMemberRole(organizationId, member, role)
        setMembers((await fetchOrganizationMembers(organizationId)).members)
        return `Membership updated for ${member}.`
      }),
      removeMember: (member: string) => run(async () => {
        await removeOrganizationMember(organizationId, member)
        if (member.toLowerCase() === email.toLowerCase()) {
          await loadEntries()
          return 'You no longer have access to that server copy.'
        }
        setMembers((await fetchOrganizationMembers(organizationId)).members)
        return `${member} no longer has access.`
      }),
    },
  }
}

export type WorkspaceSync = ReturnType<typeof useWorkspaceSync>
