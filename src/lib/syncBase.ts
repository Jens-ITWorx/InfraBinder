import type { LocalFirstData } from '../types/dataContracts'
import { createBrowserStorage, type StorageAdapter } from './storage'

/** The copy that this browser and the gateway had in common after the last synchronization. */
export type SyncBase = { version: number; data?: Partial<LocalFirstData> }

const syncBasesKey = (workspaceId: string) => `infrabinder-sync-bases-${workspaceId}`

/** Version 0 means that nothing is known, so the server copy has to be pulled before an upload. */
export async function loadSyncBase(organizationId: string, workspaceId: string, email: string, storage: StorageAdapter = createBrowserStorage()): Promise<SyncBase> {
  const bases = await storage.get<Record<string, SyncBase>>(syncBasesKey(workspaceId))
  return bases ? bases[organizationId] ?? { version: 0 } : { version: versionFromEarlierRelease(email, workspaceId) }
}

export async function saveSyncBase(organizationId: string, workspaceId: string, base: SyncBase, storage: StorageAdapter = createBrowserStorage()) {
  const key = syncBasesKey(workspaceId)
  await storage.set(key, { ...await storage.get<Record<string, SyncBase>>(key), [organizationId]: base })
}

/**
 * Must run whenever a workspace is removed or replaced by an older copy. With
 * the common copy still in place, the next upload would undo what others did.
 */
export async function forgetSyncBases(workspaceIds: string[], storage: StorageAdapter = createBrowserStorage()) {
  for (const workspaceId of new Set(workspaceIds)) await storage.set(syncBasesKey(workspaceId), {})
}

function versionFromEarlierRelease(email: string, workspaceId: string) {
  try {
    const version = Number(localStorage.getItem(`infrabinder:sync-base:${encodeURIComponent(email)}:${encodeURIComponent(workspaceId)}`))
    return Number.isSafeInteger(version) && version > 0 ? version : 0
  } catch {
    return 0
  }
}
