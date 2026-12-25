import type { LocalFirstData } from '../types/dataContracts'
import { migrateLegacyAttachmentFiles } from './attachmentBlobStore'
import { claimStore, readStoreOwners, scopeForIdentity, scopedStorageName, type BrowserStorageScope, type SharedStore, type StorageIdentity } from './browserStorageScope'
import { loadImportSnapshots, saveImportSnapshots } from './importSnapshotStore'
import { normalizeInfraData } from './repositoryNormalization'
import { loadAppSettings, saveAppSettings, snapshotsForScope, SETTINGS_STORAGE_KEY } from './settings'
import { createBrowserStorage, DATA_STORAGE_KEY } from './storage'
import { purgeWorkspaceData } from './workspaceInjection'
import { HOMELAB_WORKSPACE_ID } from './restrictedWorkspaceId'


export type AccountStorePlan = {
  scope: BrowserStorageScope
  /** A store from before accounts were kept apart, whose owner only the user knows. */
  earlier?: { source: SharedStore; workspaceCount: number }
}

/** Decides which local store a verified account uses, and whether the user must choose first. */
export async function planAccountStore(identity: StorageIdentity): Promise<AccountStorePlan> {
  const scope = scopeForIdentity(identity)
  if (scope === 'homelab') claimStore('homelab', identity)
  if (!scope.startsWith('account-')) return { scope }
  if (await createBrowserStorage(scope).get(DATA_STORAGE_KEY)) return { scope }
  const owners = readStoreOwners()
  for (const source of ['authenticated', 'homelab'] as const) {
    if (owners[source] || (source === 'homelab' && owners.homelabCopiedBy)) continue
    const data = await createBrowserStorage(source).get<LocalFirstData>(DATA_STORAGE_KEY)
    if (!data) continue
    const workspaceCount = data.workspaces.filter((item) => item.id !== HOMELAB_WORKSPACE_ID && !item.archivedAt).length
    if (workspaceCount) return { scope, earlier: { source, workspaceCount } }
  }
  return { scope }
}

/** Connects the account to the earlier store and returns the scope it uses from now on. */
export async function adoptEarlierStore(identity: StorageIdentity, source: SharedStore): Promise<BrowserStorageScope> {
  if (source === 'homelab') {
    const scope = scopeForIdentity(identity)
    await copyWithoutHomelab(scope)
    claimStore('homelabCopiedBy', identity)
    return scope
  }
  claimStore('authenticated', identity)
  return scopeForIdentity(identity)
}

async function copyWithoutHomelab(targetScope: BrowserStorageScope) {
  const source = createBrowserStorage('homelab')
  const target = createBrowserStorage(targetScope)
  const legacy = await source.get<LocalFirstData>(DATA_STORAGE_KEY)
  if (!legacy) return
  const snapshots = await loadImportSnapshots('homelab')
  const attachments = [legacy, ...snapshots.map((snapshot) => snapshot.payload)].flatMap((payload) => payload.attachments ?? [])
  const restricted = new Set(attachments.filter((item) => item.workspaceId === HOMELAB_WORKSPACE_ID).map((item) => item.id))
  const permitted = new Set(attachments.filter((item) => !restricted.has(item.id)).map((item) => item.id))
  await migrateLegacyAttachmentFiles(permitted, targetScope)
  if (localStorage.getItem(SETTINGS_STORAGE_KEY) && !localStorage.getItem(scopedStorageName(SETTINGS_STORAGE_KEY, targetScope))) {
    saveAppSettings(loadAppSettings('homelab'), targetScope)
    await saveImportSnapshots(snapshotsForScope(snapshots, targetScope), targetScope)
  }
  // Expecting revision 0 leaves a copy that another tab already edits alone.
  await target.compareAndSet(DATA_STORAGE_KEY, purgeWorkspaceData(normalizeInfraData(legacy), HOMELAB_WORKSPACE_ID), 0)
}
