import type { LocalFirstData } from '../types/dataContracts'
import type { ImportPlan } from './importExport'
import { countImportObjects } from './importExportCounts'
import { normalizeInfraData } from './repository'

export type SnapshotReason = ImportPlan['mode'] | 'csv' | 'sync' | 'sample-restore'

const reasonLabels: Partial<Record<SnapshotReason, string>> = {
  csv: 'a CSV import',
  sync: 'applying a synchronized workspace',
  'sample-restore': 'restoring the sample data',
}

export interface ImportRollbackSnapshot {
  id: string
  snapshotType: 'pre_import_snapshot'
  createdAt: string
  importMode: SnapshotReason
  workspaceCount: number
  objectCount: number
  payload: LocalFirstData
}

const maxSnapshots = 3

export function createPreImportSnapshot(
  snapshots: ImportRollbackSnapshot[],
  data: LocalFirstData,
  importMode: SnapshotReason,
  now = new Date().toISOString(),
) {
  const snapshot: ImportRollbackSnapshot = {
    id: `snapshot-${Date.parse(now) || Date.now()}-${snapshots.length + 1}`,
    snapshotType: 'pre_import_snapshot',
    createdAt: now,
    importMode,
    workspaceCount: data.workspaces.length,
    objectCount: countImportObjects(data),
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
  return `${snapshot.workspaceCount} workspaces, ${snapshot.objectCount} objects, created before ${reasonLabels[snapshot.importMode] ?? `${snapshot.importMode} import`}`
}
