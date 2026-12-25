import type { Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { fetchSyncedWorkspace, saveSyncedWorkspace, type SyncedWorkspace } from '../auth/authClient'
import { decryptBackupPayload, encryptBackupPayload } from './encryptedBackups'
import { exportWorkspaceData, type BackupPayload } from './importExport'

export async function pushEncryptedWorkspace(input: { workspace: Workspace; data: LocalFirstData; passphrase: string; organizationId: string; baseVersion: number }) {
  const backup = exportWorkspaceData(input.data, input.workspace.id)
  const envelope = await encryptBackupPayload(backup, input.passphrase)
  const encryptedPayload = JSON.stringify(envelope)
  const checksum = await sha256(encryptedPayload)
  const { workspace } = await saveSyncedWorkspace(input.workspace.id, input.organizationId, {
    name: input.workspace.name,
    encryptedPayload,
    checksum,
    baseVersion: input.baseVersion,
  })
  return { workspace, data: backup.data }
}

export async function pullEncryptedWorkspace(workspaceId: string, organizationId: string, passphrase: string): Promise<{ workspace: SyncedWorkspace; payload: BackupPayload }> {
  const { workspace } = await fetchSyncedWorkspace(workspaceId, organizationId)
  const checksum = await sha256(workspace.encryptedPayload)
  if (checksum !== workspace.checksum) throw new Error('Remote workspace integrity check failed. Nothing was imported.')
  const payload = await decryptBackupPayload(JSON.parse(workspace.encryptedPayload), passphrase)
  if (payload.meta.workspaceId !== workspaceId || payload.meta.scope !== 'workspace') throw new Error('Remote workspace scope does not match the selected workspace.')
  return { workspace, payload }
}

async function sha256(value: string) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
