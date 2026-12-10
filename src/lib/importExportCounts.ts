import type { LocalFirstData } from '../types/dataContracts'
import { countCollections, previewCollections, type CountKey, type ImportCollectionKey, type ImportCollectionPreview, type ImportConflict } from './importExportTypes'
import { labelForCollection } from './importExportConflicts'

export function countImportObjects(data: LocalFirstData) {
  return data.workspaces.length
    + data.sites.length
    + data.locations.length
    + data.users.length
    + data.assets.length
    + data.services.length
    + data.procedures.length
    + data.procedureRuns.length
    + data.commandSnippets.length
    + data.knownIssues.length
    + data.vendors.length
    + data.licenses.length
    + data.contracts.length
    + data.networkObjects.length
    + data.ipAddressRecords.length
    + data.racks.length
    + data.rackUnits.length
    + data.captureNotes.length
    + data.attachments.length
    + data.documents.length
    + data.documentVersions.length
    + data.packExports.length
    + data.tags.length
    + data.savedViews.length
    + data.templates.length
}

export function countByCollection(data: LocalFirstData): Record<CountKey, number> {
  return countCollections.reduce((counts, collection) => ({
    ...counts,
    [collection]: data[collection].length,
  }), {} as Record<CountKey, number>)
}

export function buildImportCollectionPreviews(
  incoming: LocalFirstData,
  localData: LocalFirstData,
  conflicts: ImportConflict[],
  globalWarnings: string[],
): Record<ImportCollectionKey, ImportCollectionPreview> {
  const conflictBuckets = new Map<ImportCollectionKey, ImportConflict[]>()
  conflicts.forEach((item) => {
    conflictBuckets.set(item.collection, [...(conflictBuckets.get(item.collection) ?? []), item])
  })

  return previewCollections.reduce((result, collection) => {
    const incomingItems = incoming[collection] as { id: string }[]
    const localItems = localData[collection] as { id: string }[]
    const localIds = new Set(localItems.map((item) => item.id))
    const collectionConflicts = conflictBuckets.get(collection) ?? []
    const conflictedIds = new Set(collectionConflicts.map((item) => item.incomingId))
    const warnings = collection === 'attachments'
      ? globalWarnings.filter((warning) => warning.toLowerCase().includes('attachment'))
      : []
    result[collection] = {
      collection,
      label: labelForCollection(collection),
      incomingCount: incomingItems.length,
      localCount: localItems.length,
      newCount: incomingItems.filter((item) => !localIds.has(item.id) && !conflictedIds.has(item.id)).length,
      conflictCount: collectionConflicts.length,
      duplicateCount: collectionConflicts.filter((item) => item.type.startsWith('duplicate-') || item.type === 'workspace-name').length,
      skippedCount: collectionConflicts.length,
      warningCount: warnings.length,
      warnings,
    }
    return result
  }, {} as Record<ImportCollectionKey, ImportCollectionPreview>)
}
