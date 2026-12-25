import type { LocalFirstData } from '../types/dataContracts'
import { deleteAttachmentBlobs, listAttachmentBlobIds } from './attachmentBlobStore'
import { scopedStorageName, type BrowserStorageScope } from './browserStorageScope'
import { commandRecentStorageKeys } from './commandPalette'
import { exportWorkspaceData } from './importExportBackup'
import { loadImportSnapshots, saveImportSnapshots } from './importSnapshotStore'
import { createRepository, servedDatasetKey } from './repositoryStore'
import { HOMELAB_WORKSPACE_ID, isFileOfWorkspace } from './restrictedWorkspaceId'
import { createBrowserStorage, DATA_STORAGE_KEY } from './storage'
import { forgetSyncBases } from './syncBase'
import { hasWorkspaceData, purgeWorkspaceData } from './workspaceInjection'

/**
 * Removes a gateway-served workspace, its files and its copies from this
 * browser. The records go last: they are what a next attempt recognizes after
 * an interruption.
 */
export async function clearRestrictedWorkspace(scope: BrowserStorageScope, workspaceId = HOMELAB_WORKSPACE_ID) {
  const storage = createBrowserStorage(scope)
  const data = await storage.get<LocalFirstData>(DATA_STORAGE_KEY)
  const snapshots = await loadImportSnapshots(scope)
  const copies = [data, ...snapshots.map((snapshot) => snapshot.payload)].filter((copy) => copy !== null)
  if (!data || (!copies.some((copy) => hasWorkspaceData(copy, workspaceId)) && !await storage.get(servedDatasetKey(workspaceId)))) return

  const known = copies.flatMap((copy) => copy.attachments ?? []).filter((attachment) => attachment.workspaceId === workspaceId).map((attachment) => attachment.id)
  const leftOver = (await listAttachmentBlobIds(scope)).filter((id) => isFileOfWorkspace(id, workspaceId))
  await deleteAttachmentBlobs([...new Set([...known, ...leftOver])], scope)
  await forgetSyncBases([workspaceId], storage)
  for (const key of commandRecentStorageKeys) localStorage.removeItem(scopedStorageName(key, scope))
  if (snapshots.length) {
    await saveImportSnapshots(snapshots.map((snapshot) => ({ ...snapshot, payload: purgeWorkspaceData(snapshot.payload, workspaceId) })), scope)
  }
  await createRepository(storage).clearWorkspaceData(workspaceId)
}

/** Records of the workspace that were changed here and that the gateway does not have. */
export async function countRestrictedEdits(scope: BrowserStorageScope, workspaceId = HOMELAB_WORKSPACE_ID) {
  const storage = createBrowserStorage(scope)
  const data = await storage.get<LocalFirstData>(DATA_STORAGE_KEY)
  return data ? createRepository(storage).countLocalWorkspaceEdits(data, workspaceId) : 0
}

export async function exportRestrictedWorkspace() {
  return exportWorkspaceData(await createRepository().loadAllData(), HOMELAB_WORKSPACE_ID)
}
