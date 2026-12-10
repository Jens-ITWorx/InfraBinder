import type { LocalFirstData } from '../types/dataContracts'
import { normalizeInfraData } from './repository'
import { countImportObjects } from './importExportCounts'
import { detectImportConflicts } from './importExportConflicts'
import { buildImportPreview } from './importExportPreview'
import { mergeCollections, type CountKey, type ImportConflict, type ImportMode, type ImportPlan, type ImportReport, type ImportResult } from './importExportTypes'

export function applyImportPlan(localData: LocalFirstData, payload: unknown, plan: ImportPlan): ImportResult {
  const preview = buildImportPreview(payload, localData)
  const canonicalMode = normalizeImportMode(plan.mode)
  const incoming = plan.mode === 'single-workspace'
    ? scopeDataToWorkspace(preview.data, plan.workspaceId ?? preview.data.workspaces[0]?.id ?? '')
    : plan.mode === 'import-as-new-workspace'
      ? cloneWorkspaceImport(scopeDataToWorkspace(preview.data, plan.workspaceId ?? preview.data.workspaces[0]?.id ?? ''))
    : preview.data

  if (canonicalMode === 'replace') {
    const data = normalizeInfraData({
      ...incoming,
      auditEvents: [
        buildImportAuditEvent(incoming, 'JSON import replaced local browser data'),
        ...incoming.auditEvents,
      ],
    })
    return {
      data,
      report: buildImportReport('replace', incoming, data, [], [
        'Replace mode restored the selected backup data.',
        'Attachment JSON import is metadata-only; local file blobs are not restored from JSON.',
      ]),
    }
  }

  const merge = canonicalMode === 'merge-overwrite'
    ? mergeData(localData, incoming, { overwriteConflicts: true, collectionModes: plan.collectionModes })
    : mergeData(localData, incoming, { collectionModes: plan.collectionModes, ignoreNaturalConflicts: plan.mode === 'import-as-new-workspace' })
  const normalized = normalizeInfraData({
    ...merge.data,
    auditEvents: [
        buildImportAuditEvent(incoming, importAuditSummary(plan.mode)),
      ...merge.data.auditEvents,
    ],
  })

  return {
    data: normalized,
    report: {
      mode: plan.mode,
      importedCount: merge.importedCount,
      createdCount: merge.createdCount,
      updatedCount: merge.updatedCount,
      skippedCount: merge.skippedCount,
      conflictCount: merge.conflicts.length,
      warnings: [
        ...merge.conflicts.slice(0, 8).map((conflict) => conflict.label),
        'Attachment JSON import is metadata-only; local file blobs are not restored from JSON.',
      ],
      affectedWorkspaces: affectedWorkspaceNames(incoming),
    },
  }
}

function mergeData(
  localData: LocalFirstData,
  incoming: LocalFirstData,
  options: { overwriteConflicts?: boolean; ignoreNaturalConflicts?: boolean; collectionModes?: ImportPlan['collectionModes'] } = {},
) {
  const detectedConflicts = detectImportConflicts(incoming, localData)
  const conflicts = options.ignoreNaturalConflicts
    ? detectedConflicts.filter((item) => item.type === 'object-id' || item.type === 'workspace-id')
    : detectedConflicts
  const conflictKeys = new Set(conflicts.map((item) => `${item.collection}:${item.incomingId}`))
  const localConflictIds = new Map<CountKey, Set<string>>()
  conflicts.forEach((item) => {
    if (!item.localId) return
    const current = localConflictIds.get(item.collection) ?? new Set<string>()
    current.add(item.localId)
    localConflictIds.set(item.collection, current)
  })
  let importedCount = 0
  let createdCount = 0
  let updatedCount = 0
  let skippedCount = 0
  const next = { ...localData } as LocalFirstData

  const allowedWorkspaceIds = new Set(localData.workspaces.map((workspace) => workspace.id))
  incoming.workspaces.forEach((workspace) => {
    const collectionMode = options.collectionModes?.workspaces
    const shouldOverwrite = options.overwriteConflicts || collectionMode === 'overwrite'
    if (conflictKeys.has(`workspaces:${workspace.id}`) && !shouldOverwrite) {
      skippedCount += 1
      return
    }
    const hadExisting = next.workspaces.some((item) => item.id === workspace.id)
    const duplicateIds = localConflictIds.get('workspaces') ?? new Set<string>()
    next.workspaces = [workspace, ...next.workspaces.filter((item) => item.id !== workspace.id && !duplicateIds.has(item.id))]
    allowedWorkspaceIds.add(workspace.id)
    importedCount += 1
    if (hadExisting || duplicateIds.size) updatedCount += 1
    else createdCount += 1
  })

  mergeCollections.forEach((collection) => {
    if (collection === 'workspaces') return
    const collectionMode = options.collectionModes?.[collection]
    if (collectionMode === 'skip') {
      skippedCount += (incoming[collection] as unknown[]).length
      return
    }
    const shouldOverwrite = options.overwriteConflicts || collectionMode === 'overwrite'
    const accepted: unknown[] = []
    ;(incoming[collection] as { id: string; workspaceId?: string }[]).forEach((item) => {
      if (item.workspaceId && !allowedWorkspaceIds.has(item.workspaceId)) {
        skippedCount += 1
        return
      }
      if (conflictKeys.has(`${collection}:${item.id}`) && !shouldOverwrite) {
        skippedCount += 1
        return
      }
      accepted.push(item)
      importedCount += 1
      if ((next[collection] as { id: string }[]).some((existing) => existing.id === item.id) || localConflictIds.get(collection)?.has(item.id)) updatedCount += 1
      else createdCount += 1
    })
    const localIdsToRemove = localConflictIds.get(collection) ?? new Set<string>()
    const acceptedIds = new Set((accepted as { id: string }[]).map((item) => item.id))
    next[collection] = [
      ...accepted,
      ...(next[collection] as { id: string }[]).filter((item) => !acceptedIds.has(item.id) && (!shouldOverwrite || !localIdsToRemove.has(item.id))),
    ] as never
  })

  return { data: normalizeInfraData(next), importedCount, createdCount, updatedCount, skippedCount, conflicts: options.overwriteConflicts ? [] : conflicts }
}

function scopeDataToWorkspace(data: LocalFirstData, workspaceId: string): LocalFirstData {
  return normalizeInfraData({
    ...data,
    workspaces: data.workspaces.filter((item) => item.id === workspaceId),
    sites: data.sites.filter((item) => item.workspaceId === workspaceId),
    locations: data.locations.filter((item) => item.workspaceId === workspaceId),
    users: data.users.filter((item) => item.workspaceId === workspaceId),
    assets: data.assets.filter((item) => item.workspaceId === workspaceId),
    services: data.services.filter((item) => item.workspaceId === workspaceId),
    procedures: data.procedures.filter((item) => item.workspaceId === workspaceId),
    procedureRuns: data.procedureRuns.filter((item) => item.workspaceId === workspaceId),
    commandSnippets: data.commandSnippets.filter((item) => item.workspaceId === workspaceId),
    knownIssues: data.knownIssues.filter((item) => item.workspaceId === workspaceId),
    vendors: data.vendors.filter((item) => item.workspaceId === workspaceId),
    licenses: data.licenses.filter((item) => item.workspaceId === workspaceId),
    contracts: data.contracts.filter((item) => item.workspaceId === workspaceId),
    networkObjects: data.networkObjects.filter((item) => item.workspaceId === workspaceId),
    ipAddressRecords: data.ipAddressRecords.filter((item) => item.workspaceId === workspaceId),
    racks: data.racks.filter((item) => item.workspaceId === workspaceId),
    rackUnits: data.rackUnits.filter((item) => item.workspaceId === workspaceId),
    captureNotes: data.captureNotes.filter((item) => item.workspaceId === workspaceId),
    attachments: data.attachments.filter((item) => item.workspaceId === workspaceId),
    documents: data.documents.filter((item) => item.workspaceId === workspaceId),
    documentVersions: data.documentVersions.filter((item) => item.workspaceId === workspaceId),
    packExports: data.packExports.filter((item) => item.workspaceId === workspaceId),
    tags: data.tags.filter((item) => item.workspaceId === workspaceId),
    savedViews: data.savedViews.filter((item) => item.workspaceId === workspaceId),
    auditEvents: data.auditEvents.filter((item) => item.workspaceId === workspaceId),
  })
}

function cloneWorkspaceImport(data: LocalFirstData): LocalFirstData {
  const workspace = data.workspaces[0]
  if (!workspace) return data
  const suffix = `import-${Date.now()}`
  const idMap = new Map<string, string>([[workspace.id, `${workspace.id}-${suffix}`]])
  mergeCollections.forEach((collection) => {
    ;(data[collection] as { id: string }[]).forEach((item) => {
      idMap.set(item.id, `${item.id}-${suffix}`)
    })
  })

  const remapId = (value: string | undefined) => (value ? idMap.get(value) ?? value : value)
  const remapIds = (values: string[] | undefined) => values?.map((id) => remapId(id) ?? id) ?? []
  const remapItem = <T extends object>(item: T): T => {
    const next = { ...item } as Record<string, unknown>
    if (typeof next.id === 'string') next.id = remapId(next.id)
    if (typeof next.workspaceId === 'string') next.workspaceId = remapId(next.workspaceId)
    ;[
      'siteId',
      'locationId',
      'assignedUserId',
      'ownerId',
      'vendorId',
      'licenseId',
      'contractId',
      'subnetId',
      'linkedAssetId',
      'linkedNetworkObjectId',
      'parentNetworkObjectId',
      'rackId',
      'linkedObjectId',
      'scopeId',
      'packId',
      'documentId',
      'entityId',
    ].forEach((key) => {
      if (typeof next[key] === 'string') next[key] = remapId(next[key] as string)
    })
    ;[
      'assetIds',
      'serviceIds',
      'procedureIds',
      'knownIssueIds',
      'locationIds',
      'relatedObjectIds',
      'linkedObjectIds',
      'tagIds',
      'dependencyIds',
      'networkObjectIds',
      'linkedServiceIds',
      'relatedProcedureIds',
      'relatedServiceIds',
      'attachmentIds',
    ].forEach((key) => {
      if (Array.isArray(next[key])) next[key] = remapIds(next[key] as string[])
    })
    return next as T
  }

  return normalizeInfraData({
    ...data,
    workspaces: [{ ...workspace, id: remapId(workspace.id) ?? workspace.id, name: `${workspace.name} Imported` }],
    sites: data.sites.map(remapItem),
    locations: data.locations.map(remapItem),
    users: data.users.map(remapItem),
    assets: data.assets.map(remapItem),
    services: data.services.map(remapItem),
    procedures: data.procedures.map(remapItem),
    procedureRuns: data.procedureRuns.map(remapItem),
    commandSnippets: data.commandSnippets.map(remapItem),
    knownIssues: data.knownIssues.map(remapItem),
    vendors: data.vendors.map(remapItem),
    licenses: data.licenses.map(remapItem),
    contracts: data.contracts.map(remapItem),
    networkObjects: data.networkObjects.map(remapItem),
    ipAddressRecords: data.ipAddressRecords.map(remapItem),
    racks: data.racks.map(remapItem),
    rackUnits: data.rackUnits.map(remapItem),
    captureNotes: data.captureNotes.map(remapItem),
    attachments: data.attachments.map(remapItem),
    documents: data.documents.map(remapItem),
    documentVersions: data.documentVersions.map(remapItem),
    packExports: data.packExports.map(remapItem),
    tags: data.tags.map(remapItem),
    savedViews: data.savedViews.map(remapItem),
    templates: data.templates.map(remapItem),
    auditEvents: data.auditEvents.map(remapItem),
  })
}

function buildImportReport(mode: ImportMode, incoming: LocalFirstData, data: LocalFirstData, conflicts: ImportConflict[], warnings: string[]): ImportReport {
  return {
    mode,
    importedCount: countImportObjects(incoming),
    createdCount: countImportObjects(incoming),
    updatedCount: 0,
    skippedCount: 0,
    conflictCount: conflicts.length,
    warnings,
    affectedWorkspaces: affectedWorkspaceNames(data),
  }
}

function normalizeImportMode(mode: ImportMode): ImportMode {
  if (mode === 'merge' || mode === 'single-workspace' || mode === 'skip-conflicts' || mode === 'import-as-new-workspace') return 'merge-new'
  return mode
}

function importAuditSummary(mode: ImportMode) {
  if (mode === 'single-workspace') return 'Single workspace import completed'
  if (mode === 'import-as-new-workspace') return 'Workspace backup imported as a new workspace'
  if (mode === 'merge-overwrite') return 'Import merge overwrote conflicts'
  if (mode === 'skip-conflicts') return 'Import merge skipped conflicts'
  return 'Import merge completed'
}

function buildImportAuditEvent(incoming: LocalFirstData, summary: string) {
  const workspace = incoming.workspaces[0]
  const now = new Date().toISOString()
  return {
    id: `audit-import-${Date.now()}`,
    workspaceId: workspace?.id ?? 'local-import',
    entityType: 'Workspace',
    entityId: workspace?.id ?? 'local-import',
    action: 'import' as const,
    timestamp: now,
    actor: 'local user',
    summary,
  }
}

function affectedWorkspaceNames(data: LocalFirstData) {
  return data.workspaces.map((workspace) => workspace.name)
}
