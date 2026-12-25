import type { LocalFirstData } from '../types/dataContracts'
import { normalizeInfraData } from './repository'
import { countImportObjects } from './importExportCounts'
import { detectImportConflicts } from './importExportConflicts'
import { buildImportPreview } from './importExportPreview'
import { mergeCollections, type ImportMode, type ImportPlan, type ImportResult } from './importExportTypes'
import { applyWorkspaceData, extractWorkspaceData } from './workspaceInjection'

type ImportedRecord = { id: string; workspaceId?: string }
type MergeOptions = { overwriteConflicts?: boolean; collectionModes?: ImportPlan['collectionModes'] }

const attachmentNotice = 'Attachment JSON import is metadata-only; local file blobs are not restored from JSON.'

export function applyImportPlan(localData: LocalFirstData, payload: unknown, plan: ImportPlan): ImportResult {
  const { data: backup } = buildImportPreview(payload, localData)
  const workspaceId = plan.workspaceId ?? backup.workspaces[0]?.id ?? ''
  const oneWorkspace = plan.mode === 'single-workspace' || plan.mode === 'replace-workspace' || plan.mode === 'import-as-new-workspace'
  const scoped = oneWorkspace ? scopeDataToWorkspace(backup, workspaceId) : backup
  const incoming = plan.mode === 'import-as-new-workspace' ? copyAsNewWorkspace(scoped) : scoped

  if (plan.mode === 'replace' || plan.mode === 'replace-workspace') {
    const replaced = plan.mode === 'replace' ? incoming : applyWorkspaceData(localData, workspaceId, incoming)
    return {
      data: withImportEvent(replaced, incoming, plan.mode),
      report: {
        mode: plan.mode,
        importedCount: countImportObjects(incoming),
        createdCount: countImportObjects(incoming),
        updatedCount: 0,
        skippedCount: 0,
        conflictCount: 0,
        warnings: [plan.mode === 'replace' ? 'Replace mode restored the selected backup data.' : 'The workspace now matches the backup.', attachmentNotice],
        affectedWorkspaces: workspaceNames(incoming),
      },
    }
  }

  const merge = mergeData(localData, incoming, { overwriteConflicts: plan.mode === 'merge-overwrite', collectionModes: plan.collectionModes })
  return {
    data: withImportEvent(merge.data, incoming, plan.mode),
    report: {
      mode: plan.mode,
      importedCount: merge.createdCount + merge.updatedCount,
      createdCount: merge.createdCount,
      updatedCount: merge.updatedCount,
      skippedCount: merge.skippedCount,
      conflictCount: merge.skippedLabels.length,
      warnings: [...merge.notices, ...merge.skippedLabels.slice(0, 8), attachmentNotice],
      affectedWorkspaces: workspaceNames(incoming),
    },
  }
}

/**
 * Records are matched by id, or by a natural key such as an asset tag, and only
 * within one workspace. A matched record keeps its local id, and links in the
 * file follow it.
 */
function mergeData(localData: LocalFirstData, file: LocalFirstData, options: MergeOptions) {
  const conflicts = detectImportConflicts(file, localData)
  const localIdFor = new Map(conflicts.flatMap((item) => item.type.startsWith('duplicate-') && item.localId ? [[item.incomingId, item.localId] as const] : []))
  const incoming = remapIds(file, localIdFor)
  const next = { ...localData } as LocalFirstData
  const workspaceIds = new Set([...localData.workspaces, ...incoming.workspaces].map((item) => item.id))
  const skippedLabels: string[] = []
  let createdCount = 0
  let updatedCount = 0
  let skippedCount = 0

  for (const collection of mergeCollections) {
    const mode = options.collectionModes?.[collection]
    const overwrite = mode === 'overwrite' || (options.overwriteConflicts && mode !== 'merge-new')
    const existing = new Map((localData[collection] as ImportedRecord[]).map((item) => [item.id, item]))
    const accepted = new Map<string, ImportedRecord>()
    for (const item of incoming[collection] as ImportedRecord[]) {
      const current = existing.get(item.id)
      const foreign = current && current.workspaceId !== item.workspaceId
      if (mode === 'skip' || accepted.has(item.id) || foreign || (current && !overwrite) || (item.workspaceId && !workspaceIds.has(item.workspaceId))) {
        skippedCount += 1
        if (foreign) skippedLabels.push(`Skipped ${item.id}: that ID belongs to another workspace here`)
        else if (current && mode !== 'skip') skippedLabels.push(`Already present: ${item.id}`)
        continue
      }
      accepted.set(item.id, item)
      if (current) updatedCount += 1
      else createdCount += 1
    }
    const kept = (localData[collection] as ImportedRecord[]).map((item) => accepted.get(item.id) ?? item)
    next[collection] = [...[...accepted.values()].filter((item) => !existing.has(item.id)), ...kept] as never
  }

  const knownEvents = new Set(localData.auditEvents.map((item) => item.id))
  next.auditEvents = [...localData.auditEvents, ...incoming.auditEvents.filter((item) => !knownEvents.has(item.id) && workspaceIds.has(item.workspaceId))]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  return {
    data: next,
    createdCount,
    updatedCount,
    skippedCount,
    skippedLabels,
    notices: conflicts.filter((item) => item.type === 'workspace-name').map((item) => `${item.label}. Both are kept.`),
  }
}

function scopeDataToWorkspace(data: LocalFirstData, workspaceId: string): LocalFirstData {
  const empty = Object.fromEntries(Object.keys(data).map((collection) => [collection, []])) as unknown as LocalFirstData
  return { ...empty, ...extractWorkspaceData(data, workspaceId) }
}

function copyAsNewWorkspace(data: LocalFirstData): LocalFirstData {
  const suffix = `import-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const ids = new Map([...mergeCollections, 'auditEvents' as const].flatMap((collection) =>
    (data[collection] as ImportedRecord[]).map((item) => [item.id, `${item.id}-${suffix}`] as const)))
  const copy = remapIds(data, ids)
  return {
    ...copy,
    workspaces: copy.workspaces.map((item) => ({ ...item, name: `${item.name} Imported` })),
    // The files stay with the original; without a reference the copy says so.
    attachments: copy.attachments.map((item) => ({ ...item, storageRef: '' })),
  }
}

/** Service dependencies hold either an id or a plain name. */
const referenceField = /^id$|Ids?$|^dependencies$/

/** Rewrites ids wherever a record refers to another one, at any depth. */
function remapIds<T>(value: T, ids: ReadonlyMap<string, string>): T {
  if (!ids.size) return value
  const visit = (current: unknown, isReference: boolean): unknown => {
    if (typeof current === 'string') return isReference ? ids.get(current) ?? current : current
    if (Array.isArray(current)) return current.map((item) => visit(item, isReference))
    if (!current || typeof current !== 'object') return current
    return Object.fromEntries(Object.entries(current).map(([key, item]) => [key, visit(item, referenceField.test(key))]))
  }
  return visit(value, false) as T
}

function withImportEvent(data: LocalFirstData, incoming: LocalFirstData, mode: ImportMode) {
  const workspaceId = incoming.workspaces[0]?.id ?? 'local-import'
  return normalizeInfraData({
    ...data,
    auditEvents: [{
      id: `audit-import-${Date.now()}`,
      workspaceId,
      entityType: 'Workspace',
      entityId: workspaceId,
      action: 'import' as const,
      timestamp: new Date().toISOString(),
      actor: 'local user',
      summary: importAuditSummary(mode),
    }, ...data.auditEvents],
  })
}

function importAuditSummary(mode: ImportMode) {
  if (mode === 'replace') return 'JSON import replaced local browser data'
  if (mode === 'replace-workspace') return 'Workspace restored from a backup'
  if (mode === 'single-workspace') return 'Single workspace import completed'
  if (mode === 'import-as-new-workspace') return 'Workspace backup imported as a new workspace'
  if (mode === 'merge-overwrite') return 'Import merge overwrote conflicts'
  if (mode === 'skip-conflicts') return 'Import merge skipped conflicts'
  return 'Import merge completed'
}

function workspaceNames(data: LocalFirstData) {
  return data.workspaces.map((workspace) => workspace.name)
}
