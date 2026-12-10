import type { LocalFirstData } from '../types/dataContracts'
import { importBackupPayload } from './importExportBackup'
import { countByCollection, countImportObjects, buildImportCollectionPreviews } from './importExportCounts'
import { detectImportConflicts } from './importExportConflicts'
import { previewCollections, type BackupPayload, type ImportPreview } from './importExportTypes'

export function buildImportPreview(payload: unknown, localData: LocalFirstData): ImportPreview {
  const candidate = payload as Partial<BackupPayload>
  const data = importBackupPayload(payload)
  const warnings = [
    'Choose a merge mode to control conflicts, or replace to restore the backup exactly.',
    'Attachment JSON import is metadata-only; local file blobs are not restored from JSON.',
    'Secret-like fields and values passed the local no-secrets guardrail.',
  ]
  if (data.attachments.some((attachment) => 'blobDataUrl' in attachment && attachment.blobDataUrl)) {
    warnings.push('Attachment blob data was present in the file and will be ignored by JSON export/import policy.')
  }
  const conflicts = detectImportConflicts(data, localData)
  const collections = buildImportCollectionPreviews(data, localData, conflicts, warnings)
  return {
    scope: candidate.meta?.scope ?? 'all-workspaces',
    dataVersion: candidate.meta?.version ?? 0,
    workspaceName: candidate.meta?.workspaceName,
    workspaces: data.workspaces.map((workspace) => ({ id: workspace.id, name: workspace.name })),
    counts: countByCollection(data),
    collections,
    collectionList: previewCollections.map((collection) => collections[collection]),
    totalObjects: countImportObjects(data),
    conflicts,
    warnings,
    noSecrets: { status: 'passed' },
    data,
  }
}
