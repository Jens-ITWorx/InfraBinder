import type { LocalFirstData } from '../types/dataContracts'
import { importBackupPayload, type BackupPayload } from './importExport'
import { normalizeInfraData } from './repository'
import { countChangedRecords, mergeLocalChanges } from './storeMerge'
import { applyWorkspaceData, extractWorkspaceData, hasWorkspaceData } from './workspaceInjection'

export type RemoteWorkspaceResult = {
  data: LocalFirstData
  /** What applying does to this browser's copy of the workspace. */
  summary: { added: number; changed: number; removed: number; keptLocal: number }
}

/**
 * Brings the remote copy of one workspace into the local store. `base` is the
 * copy both sides had after the previous synchronization, so edits made here
 * since then survive. Without it the remote copy wins, and records that exist
 * only in this browser stay. A workspace that is not here comes back complete.
 */
export function applyRemoteWorkspace(local: LocalFirstData, remote: BackupPayload, base?: Partial<LocalFirstData>): RemoteWorkspaceResult {
  const workspaceId = remote.meta.workspaceId ?? remote.data.workspaces[0]?.id ?? ''
  const incoming = importBackupPayload(remote)
  const theirs = normalizeInfraData(applyWorkspaceData(local, workspaceId, incoming))
  const previous = base && hasWorkspaceData(local, workspaceId)
    ? normalizeInfraData(applyWorkspaceData(local, workspaceId, base))
    : onlyRecordsKnownTo(local, theirs)
  const data = normalizeInfraData(mergeLocalChanges(previous, local, theirs))

  const before = indexWorkspace(local, workspaceId)
  const after = indexWorkspace(data, workspaceId)
  const kept = [...after.keys()].filter((key) => before.has(key))
  const total = countChangedRecords(extractWorkspaceData(local, workspaceId), extractWorkspaceData(data, workspaceId))
  const added = after.size - kept.length
  const removed = before.size - kept.length
  return {
    data,
    summary: {
      added,
      removed,
      changed: total - added - removed,
      keptLocal: countChangedRecords(extractWorkspaceData(theirs, workspaceId), extractWorkspaceData(data, workspaceId)),
    },
  }
}

function onlyRecordsKnownTo(local: LocalFirstData, theirs: LocalFirstData): LocalFirstData {
  return Object.fromEntries(Object.entries(local).map(([collection, items]) => {
    const known = new Set((theirs[collection as keyof LocalFirstData] as { id: string }[]).map((item) => item.id))
    return [collection, (items as { id: string }[]).filter((item) => known.has(item.id))]
  })) as unknown as LocalFirstData
}

function indexWorkspace(data: LocalFirstData, workspaceId: string) {
  return new Map(Object.entries(extractWorkspaceData(data, workspaceId))
    .filter(([collection]) => collection !== 'auditEvents')
    .flatMap(([collection, items]) => (items as { id: string }[]).map((item) => [`${collection}:${item.id}`, item] as const)))
}
