import type { AuditEvent, Document, DocumentVersion, PackExport } from '../types'
import type { DocumentationPack, DocumentationPackOptions } from './documentationPackTypes'
import type { LocalFirstData } from '../types/dataContracts'
import { documentScopeProblem, documentTypeRules } from './documentScopes'
import { renderMarkdownDocumentTemplate } from './documentTemplates'
import { appendAuditEvent } from './lifecycle'
import { newRecordId } from './recordIds'
import { scopeRecordData, scopeWorkspaceData } from './workspaceDataScope'
import { buildDocumentMarkdown } from './workspaceMarkdown'
import type { DocumentOptions } from './workspaceTypes'

/** Generator choices plus the Markdown template, when one replaced the default layout. */
export type SavedDocumentOptions = DocumentOptions & { templateId?: string }

export type SavedDocumentResult = {
  data: LocalFirstData
  document: Document
  version?: DocumentVersion
}

export type PackExportResult = {
  data: LocalFirstData
  packExport: PackExport
}

export type DocumentLifecycleStatus = NonNullable<Document['status']>

export type DocumentLifecycleSummary = {
  generated: Document[]
  reviewed: Document[]
  approved: Document[]
  stale: Document[]
  needsReview: Document[]
}

export type DocumentRegenerationPreview = {
  document: Document
  options: SavedDocumentOptions
  content: string
  summary: {
    oldLength: number
    newLength: number
    changedHeadings: string[]
    sourceUpdatedAt?: string
  }
}

export function createSavedDocument(data: LocalFirstData, options: SavedDocumentOptions, content: string, now = new Date().toISOString()): SavedDocumentResult {
  const existing = data.documents.find((document) =>
    !document.archivedAt
    && document.workspaceId === options.workspaceId
    && document.documentType === options.documentType
    && document.scopeType === options.scope
    && (document.scopeId ?? '') === (options.scopeId ?? '')
    && (document.generationOptions?.templateId ?? '') === (options.templateId ?? ''),
  )
  const generationOptions = generationOptionsOf(options)
  if (existing) return createDocumentVersion(data, existing.id, content, 'Regenerated from Document Generator', now, { generationOptions })

  const documentTypeLabel = sentenceLabel(options.documentType)
  const template = options.templateId ? data.templates.find((item) => item.id === options.templateId) : undefined
  const title = `${documentTypeLabel}${options.scopeId ? ` - ${options.scopeId}` : ''}${template ? ` (${template.name})` : ''}`
  const document: Document = {
    id: newRecordId('doc', options.workspaceId),
    workspaceId: options.workspaceId,
    title,
    type: options.documentType,
    scope: options.scope,
    status: 'generated',
    documentType: options.documentType,
    scopeType: options.scope,
    scopeId: options.scopeId,
    content,
    generatedAt: now,
    sourceVersion: 'local-first-v3.3',
    relatedObjectIds: options.scopeId ? [options.scopeId] : [],
    generationOptions,
    createdAt: now,
    updatedAt: now,
  }
  const version = buildDocumentVersion(document, 1, content, now, 'Initial saved document version')
  const next = {
    ...data,
    documents: [document, ...data.documents],
    documentVersions: [version, ...data.documentVersions],
    auditEvents: withAudit(data, document, 'Document', 'create', `Document ${documentTypeLabel} saved`, now),
  }
  return { data: next, document, version }
}

export function createDocumentVersion(
  data: LocalFirstData,
  documentId: string,
  content: string,
  notes = 'Saved document updated',
  now = new Date().toISOString(),
  { generationOptions, action = 'saved' }: { generationOptions?: Document['generationOptions']; action?: 'saved' | 'regenerated' } = {},
): SavedDocumentResult {
  const document = data.documents.find((item) => item.id === documentId)
  if (!document) throw new Error('Saved document not found')
  const currentVersions = documentVersionsForDocument(data, documentId, true)
  const nextNumber = Math.max(0, ...currentVersions.map((version) => version.versionNumber)) + 1
  // A review or approval was given to the old content, so it stays behind with that version.
  const signOff = document.approvedAt ? `Approved ${document.approvedAt}` : document.reviewedAt ? `Reviewed ${document.reviewedAt}` : ''
  const updatedDocument: Document = {
    ...document,
    content,
    status: 'generated',
    reviewedAt: undefined,
    approvedAt: undefined,
    staleReason: undefined,
    generationOptions: generationOptions ?? document.generationOptions,
    generatedAt: now,
    updatedAt: now,
  }
  const version = buildDocumentVersion(updatedDocument, nextNumber, content, now, notes)
  const signedVersionId = signOff ? currentVersions[0]?.id : undefined
  return {
    data: {
      ...data,
      documents: data.documents.map((item) => item.id === documentId ? updatedDocument : item),
      documentVersions: [version, ...data.documentVersions.map((item) => item.id === signedVersionId ? { ...item, notes: [item.notes, signOff].filter(Boolean).join('. ') } : item)],
      auditEvents: withAudit(data, document, 'Document', 'update', `Document ${document.title} ${action} as version ${nextNumber}`, now),
    },
    document: updatedDocument,
    version,
  }
}

export function buildDocumentRegenerationPreview(
  data: LocalFirstData,
  documentId: string,
): DocumentRegenerationPreview {
  const document = data.documents.find((item) => item.id === documentId)
  if (!document) throw new Error('Saved document not found')
  const options = documentOptionsFromSavedDocument(document)
  const problem = documentScopeProblem(data, options)
  if (problem) throw new Error(problem)
  const content = generateContent(data, options)
  return {
    document,
    options,
    content,
    summary: {
      oldLength: document.content.length,
      newLength: content.length,
      changedHeadings: changedHeadings(document.content, content),
      sourceUpdatedAt: sourceUpdatedAt(data, document),
    },
  }
}

export function regenerateSavedDocument(
  data: LocalFirstData,
  documentId: string,
  now = new Date().toISOString(),
): SavedDocumentResult {
  const preview = buildDocumentRegenerationPreview(data, documentId)
  const currentVersions = documentVersionsForDocument(data, documentId, true)
  const nextNumber = Math.max(0, ...currentVersions.map((version) => version.versionNumber)) + 1
  return createDocumentVersion(data, documentId, preview.content, `Regenerated from current source data as version ${nextNumber}`, now, { action: 'regenerated' })
}

function generateContent(data: LocalFirstData, options: SavedDocumentOptions) {
  if (!options.templateId) return buildDocumentMarkdown(data, options)
  const template = data.templates.find((item) => item.id === options.templateId)
  if (!template) throw new Error('The Markdown template of this document no longer exists. Generate it again in the Document Generator.')
  return renderMarkdownDocumentTemplate(data, template, { ...options, generatedAt: new Date().toISOString() })
}

export function markDocumentReviewed(data: LocalFirstData, documentId: string, now = new Date().toISOString()): SavedDocumentResult {
  return updateDocumentLifecycle(data, documentId, 'reviewed', now, {
    reviewedAt: now,
    staleReason: undefined,
  }, 'marked as reviewed')
}

export function markDocumentApproved(data: LocalFirstData, documentId: string, now = new Date().toISOString()): SavedDocumentResult {
  return updateDocumentLifecycle(data, documentId, 'approved', now, {
    reviewedAt: data.documents.find((item) => item.id === documentId)?.reviewedAt ?? now,
    approvedAt: now,
    staleReason: undefined,
  }, 'approved')
}

export function revertDocumentToDraft(data: LocalFirstData, documentId: string, now = new Date().toISOString()): SavedDocumentResult {
  return updateDocumentLifecycle(data, documentId, 'draft', now, {
    reviewedAt: undefined,
    approvedAt: undefined,
    staleReason: undefined,
  }, 'reverted to draft')
}

export function documentLifecycleSummary(data: LocalFirstData, workspaceId: string): DocumentLifecycleSummary {
  const documents = documentsForWorkspace(data, workspaceId)
  const stale = documents.filter((document) => isDocumentStale(data, document))
  return {
    generated: documents.filter((document) => (document.status ?? 'generated') === 'generated'),
    reviewed: documents.filter((document) => document.status === 'reviewed'),
    approved: documents.filter((document) => document.status === 'approved'),
    stale,
    needsReview: documents.filter((document) => ['draft', 'generated', 'stale'].includes(document.status ?? 'generated') || stale.some((item) => item.id === document.id)),
  }
}

export function archiveSavedDocument(data: LocalFirstData, documentId: string, now = new Date().toISOString()): SavedDocumentResult {
  const document = data.documents.find((item) => item.id === documentId)
  if (!document) throw new Error('Saved document not found')
  const archived = { ...document, archivedAt: now, updatedAt: now }
  return {
    data: {
      ...data,
      documents: data.documents.map((item) => item.id === documentId ? archived : item),
      auditEvents: withAudit(data, document, 'Document', 'archive', `Document ${document.title} archived`, now),
    },
    document: archived,
  }
}

export function documentsForWorkspace(data: LocalFirstData, workspaceId: string, includeArchived = false) {
  return data.documents.filter((document) => document.workspaceId === workspaceId && (includeArchived || !document.archivedAt))
}

export function documentVersionsForDocument(data: LocalFirstData, documentId: string, includeArchivedDocument = false) {
  const document = data.documents.find((item) => item.id === documentId)
  if (!document || (!includeArchivedDocument && document.archivedAt)) return []
  return data.documentVersions
    .filter((version) => version.documentId === documentId && version.workspaceId === document.workspaceId)
    .sort((left, right) => right.versionNumber - left.versionNumber || right.createdAt.localeCompare(left.createdAt))
}

export function createPackExportRecord(
  data: LocalFirstData,
  pack: DocumentationPack,
  options: DocumentationPackOptions,
  title = `${titleCase(options.packType.replaceAll('-', ' '))}`,
  templateId?: string,
  now = pack.generatedAt,
): PackExportResult {
  const scope = packScope(options)
  const packExport: PackExport = {
    id: newRecordId('pack', options.workspaceId),
    workspaceId: options.workspaceId,
    packType: options.packType,
    title,
    fileNames: pack.files.map((file) => file.name).concat(pack.binaryFiles.map((file) => file.name)),
    generatedAt: pack.generatedAt,
    scopeType: scope.scopeType,
    scopeId: scope.scopeId,
    templateId,
    metadata: {
      includedCount: pack.includedCount,
      excludedCount: pack.excludedCount,
      folderName: pack.folderName,
      scopeLabel: pack.scopeLabel,
    },
    createdAt: now,
    updatedAt: now,
  }
  return {
    data: {
      ...data,
      packExports: [packExport, ...data.packExports],
      auditEvents: withAudit(data, packExport, 'PackExport', 'export', `Pack ${title} saved`, now),
    },
    packExport,
  }
}

export function archiveSavedPackExport(data: LocalFirstData, packExportId: string, now = new Date().toISOString()): PackExportResult {
  const packExport = data.packExports.find((item) => item.id === packExportId)
  if (!packExport) throw new Error('Pack export record not found')
  const archived = { ...packExport, archivedAt: now, updatedAt: now }
  return {
    data: {
      ...data,
      packExports: data.packExports.map((item) => item.id === packExportId ? archived : item),
      auditEvents: withAudit(data, packExport, 'PackExport', 'archive', `Pack ${packExport.title} archived`, now),
    },
    packExport: archived,
  }
}

export function packExportsForWorkspace(data: LocalFirstData, workspaceId: string, includeArchived = false) {
  return data.packExports.filter((packExport) => packExport.workspaceId === workspaceId && (includeArchived || !packExport.archivedAt))
}

function packScope(options: DocumentationPackOptions) {
  if (options.packType === 'site-handover') return { scopeType: 'site', scopeId: options.siteId }
  if (options.packType === 'service-runbook') return { scopeType: 'service', scopeId: options.serviceId }
  if (options.packType === 'missing-information') return { scopeType: 'missing_information' }
  return { scopeType: 'workspace' }
}

function withAudit(data: LocalFirstData, record: { id: string; workspaceId: string }, entityType: string, action: AuditEvent['action'], summary: string, now: string) {
  return appendAuditEvent(data.auditEvents, { workspaceId: record.workspaceId, entityType, entityId: record.id, action, summary }, now)
}

function buildDocumentVersion(document: Document, versionNumber: number, content: string, now: string, notes?: string): DocumentVersion {
  return {
    id: newRecordId('docver', document.id),
    workspaceId: document.workspaceId,
    documentId: document.id,
    versionNumber,
    content,
    createdAt: now,
    createdBy: 'local user',
    sourceScope: `${document.scopeType}:${document.scopeId ?? document.workspaceId}`,
    sourceHash: hashContent(content),
    notes,
  }
}

function updateDocumentLifecycle(
  data: LocalFirstData,
  documentId: string,
  status: DocumentLifecycleStatus,
  now: string,
  fields: Partial<Document>,
  auditSummary: string,
): SavedDocumentResult {
  const document = data.documents.find((item) => item.id === documentId)
  if (!document) throw new Error('Saved document not found')
  const updatedDocument: Document = {
    ...document,
    ...fields,
    status,
    updatedAt: now,
  }
  return {
    data: {
      ...data,
      documents: data.documents.map((item) => item.id === documentId ? updatedDocument : item),
      auditEvents: withAudit(data, document, 'Document', 'review', `Document ${document.title} ${auditSummary}`, now),
    },
    document: updatedDocument,
  }
}

function generationOptionsOf({ detailLevel, includeRelations, includeKnownIssues, includeProcedures, includeMissingInfo, includeSupportNotes, includeNetworkSummary, templateId }: SavedDocumentOptions): Document['generationOptions'] {
  return { detailLevel, includeRelations, includeKnownIssues, includeProcedures, includeMissingInfo, includeSupportNotes, includeNetworkSummary, ...(templateId ? { templateId } : {}) }
}

function documentOptionsFromSavedDocument(document: Document): SavedDocumentOptions {
  const documentType = document.documentType as DocumentOptions['documentType']
  const scope = document.scopeType as DocumentOptions['scope']
  const scopes = documentTypeRules[documentType]?.scopes ?? []
  // Workspace-wide reports used to be saved with whatever record happened to be selected.
  const isWorkspaceWide = !scopes.includes(scope) && scopes.includes('full workspace')
  return {
    workspaceId: document.workspaceId,
    scope: isWorkspaceWide ? 'full workspace' : scope,
    scopeId: isWorkspaceWide ? undefined : document.scopeId,
    documentType,
    ...(document.generationOptions ?? {
      detailLevel: 'standard',
      includeRelations: true,
      includeKnownIssues: true,
      includeProcedures: true,
      includeMissingInfo: true,
      includeSupportNotes: true,
      includeNetworkSummary: true,
    }),
  }
}

function changedHeadings(oldContent: string, newContent: string) {
  const oldHeadings = new Set(extractHeadings(oldContent))
  return extractHeadings(newContent).filter((heading) => !oldHeadings.has(heading))
}

function extractHeadings(content: string) {
  return content
    .split('\n')
    .filter((line) => /^#{1,3}\s+/.test(line))
    .map((line) => line.replace(/^#{1,3}\s+/, '').trim())
}

const sourceCollections = ['sites', 'locations', 'users', 'assets', 'services', 'procedures', 'knownIssues', 'vendors', 'licenses', 'contracts', 'networkObjects', 'ipAddressRecords', 'racks', 'rackUnits', 'captureNotes', 'attachments'] as const

type SourceRecord = { id: string; workspaceId: string; updatedAt?: string; archivedAt?: string }

/** The latest change among the records a document prints: one record and its links, everything in its scope, or the whole workspace. */
function sourceUpdatedAt(data: LocalFirstData, document: Document) {
  const { scope, scopeId, workspaceId, detailLevel } = documentOptionsFromSavedDocument(document)
  const recordsOf = (names: ReadonlyArray<typeof sourceCollections[number] | 'commandSnippets' | 'procedureRuns'>) =>
    names.flatMap((name): SourceRecord[] => data[name]).filter((item) => item.workspaceId === workspaceId)
  const records = recordsOf(sourceCollections)
  let inScope = [...records, ...data.workspaces.filter((item) => item.id === workspaceId)] as SourceRecord[]
  if (scopeId) {
    const ids = scope === 'site' || scope === 'location' || scope === 'service' || scope === 'asset'
      ? scopeRecordData(scopeWorkspaceData(data, workspaceId), scope, scopeId).ids
      : new Set<string>()
    linkedRecords(records, new Set([scopeId])).forEach((item) => ids.add(item.id))
    // A user document also prints the issues and procedures of the user's equipment and services.
    if (scope === 'user') linkedRecords(recordsOf(['knownIssues', 'procedures']), ids).forEach((item) => ids.add(item.id))
    inScope = records.filter((item) => ids.has(item.id))
    if (scope === 'procedure' && detailLevel === 'extended') inScope.push(...linkedRecords(recordsOf(['commandSnippets', 'procedureRuns']), new Set([scopeId])))
  }
  return inScope.flatMap((item) => [item.updatedAt, item.archivedAt]).reduce((newest, value) => timeOf(value) > timeOf(newest) ? value : newest, undefined)
}

/** The records in `ids`, those they link to and those that link to them. */
function linkedRecords(records: SourceRecord[], ids: Set<string>) {
  const links = (item: SourceRecord) => Object.entries(item).flatMap(([key, value]) => key === 'workspaceId' ? [] : key.endsWith('Ids') ? (value as unknown as string[] | undefined) ?? [] : key.endsWith('Id') ? [value as string] : [])
  const linkedFrom = new Set(records.filter((item) => ids.has(item.id)).flatMap(links))
  return records.filter((item) => ids.has(item.id) || linkedFrom.has(item.id) || links(item).some((id) => ids.has(id)))
}

const timeOf = (value?: string) => Date.parse(value ?? '') || 0

function isDocumentStale(data: LocalFirstData, document: Document) {
  return timeOf(sourceUpdatedAt(data, document)) > timeOf(document.generatedAt)
}

function titleCase(value: string) {
  return value.replaceAll('_', ' ').replaceAll('-', ' ').replace(/\b\w/g, (match) => match.toUpperCase())
}

function sentenceLabel(value: string) {
  const normalized = value.replaceAll('_', ' ').replaceAll('-', ' ')
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

function hashContent(content: string) {
  let hash = 0
  for (let index = 0; index < content.length; index += 1) {
    hash = ((hash << 5) - hash + content.charCodeAt(index)) | 0
  }
  return Math.abs(hash).toString(36)
}
