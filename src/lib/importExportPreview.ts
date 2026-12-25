import type { LocalFirstData } from '../types/dataContracts'
import { importBackupPayload } from './importExportBackup'
import { countByCollection, countImportObjects, buildImportCollectionPreviews } from './importExportCounts'
import { detectImportConflicts } from './importExportConflicts'
import { findSecretLocations } from './importExportSecrets'
import { previewCollections, type BackupPayload, type ImportPreview } from './importExportTypes'

export function buildImportPreview(payload: unknown, localData: LocalFirstData): ImportPreview {
  const candidate = payload as Partial<BackupPayload>
  const data = importBackupPayload(payload)
  const warnings = [
    'Choose a merge mode to control conflicts, or replace to restore the backup exactly.',
    'Attachment JSON import is metadata-only; local file blobs are not restored from JSON.',
  ]
  if (candidate.data?.attachments?.some((attachment) => attachment.blobDataUrl)) {
    warnings.push('Attachment blob data was present in the file and will be ignored by JSON export/import policy.')
  }
  const secretLocations = findSecretLocations(data)
  if (secretLocations.length) {
    warnings.push(`${secretLocations.length} record${secretLocations.length === 1 ? '' : 's'} may contain text that looks like a password or key. Replace it with a pointer to your password manager: ${secretLocations.slice(0, 5).join('; ')}`)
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
    secretLocations,
    data,
  }
}
