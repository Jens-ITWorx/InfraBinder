import type { LocalFirstData } from '../types/dataContracts'
import type { ImportPlan } from './importExport'
import { normalizeInfraData } from './repository'

export interface ImportRollbackSnapshot {
  id: string
  snapshotType: 'pre_import_snapshot'
  createdAt: string
  importMode: ImportPlan['mode']
  workspaceCount: number
  objectCount: number
  payload: LocalFirstData
}

const maxSnapshots = 3

export function createPreImportSnapshot(
  snapshots: ImportRollbackSnapshot[],
  data: LocalFirstData,
  importMode: ImportPlan['mode'],
  now = new Date().toISOString(),
) {
  const snapshot: ImportRollbackSnapshot = {
    id: `snapshot-${Date.parse(now) || Date.now()}-${snapshots.length + 1}`,
    snapshotType: 'pre_import_snapshot',
    createdAt: now,
    importMode,
    workspaceCount: data.workspaces.length,
    objectCount: countObjects(data),
    payload: normalizeInfraData(data),
  }
  return [snapshot, ...snapshots]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, maxSnapshots)
}

export function restoreImportSnapshotData(snapshots: ImportRollbackSnapshot[], snapshotId: string): LocalFirstData {
  const snapshot = snapshots.find((item) => item.id === snapshotId)
  if (!snapshot) throw new Error('Import snapshot not found')
  return normalizeInfraData(snapshot.payload)
}

export function deleteImportSnapshot(snapshots: ImportRollbackSnapshot[], snapshotId: string) {
  return snapshots.filter((snapshot) => snapshot.id !== snapshotId)
}

export function summarizeImportSnapshot(snapshot: ImportRollbackSnapshot) {
  return `${snapshot.workspaceCount} workspaces, ${snapshot.objectCount} objects, created before ${snapshot.importMode} import`
}

function countObjects(data: LocalFirstData) {
  return data.workspaces.length
    + data.sites.length
    + data.locations.length
    + data.users.length
    + data.assets.length
    + data.services.length
    + data.procedures.length
    + data.knownIssues.length
    + data.vendors.length
    + data.licenses.length
    + data.contracts.length
    + data.networkObjects.length
    + data.captureNotes.length
    + data.attachments.length
    + data.documents.length
    + data.documentVersions.length
    + data.packExports.length
    + data.tags.length
    + data.savedViews.length
    + data.templates.length
}
