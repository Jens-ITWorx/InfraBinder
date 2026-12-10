import type { AuditEvent, Document, DocumentVersion, PackExport } from '../types'
import type { DocumentationPack, DocumentationPackOptions } from './documentationPackTypes'
import type { LocalFirstData } from '../types/dataContracts'
import { buildDocumentMarkdown } from './workspaceMarkdown'
import type { DocumentOptions } from './workspaceTypes'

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
  options: DocumentOptions
  content: string
  summary: {
    oldLength: number
    newLength: number
    changedHeadings: string[]
    sourceUpdatedAt?: string
  }
}

export function createSavedDocument(data: LocalFirstData, options: DocumentOptions, content: string, now = new Date().toISOString()): SavedDocumentResult {
  const existing = data.documents.find((document) =>
    !document.archivedAt
    && document.workspaceId === options.workspaceId
    && document.documentType === options.documentType
    && document.scopeType === options.scope
    && (document.scopeId ?? '') === (options.scopeId ?? ''),
  )
  if (existing) return createDocumentVersion(data, existing.id, content, 'Regenerated from Document Generator', now)

  const documentTypeLabel = sentenceLabel(options.documentType)
  const title = `${documentTypeLabel}${options.scopeId ? ` - ${options.scopeId}` : ''}`
  const document: Document = {
    id: uniqueId('doc', `${options.workspaceId}-${options.documentType}-${options.scopeId ?? options.scope}`, now),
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
    createdAt: now,
    updatedAt: now,
  }
  const version = buildDocumentVersion(document, 1, content, now, 'Initial saved document version')
  const next = {
    ...data,
    documents: [document, ...data.documents],
    documentVersions: [version, ...data.documentVersions],
    auditEvents: [
      ...data.auditEvents,
      auditEvent(options.workspaceId, 'Document', document.id, 'create', `Document ${documentTypeLabel} saved`, now),
    ],
  }
  return { data: next, document, version }
}

export function createDocumentVersion(
  data: LocalFirstData,
  documentId: string,
  content: string,
  notes = 'Saved document updated',
  now = new Date().toISOString(),
): SavedDocumentResult {
  const document = data.documents.find((item) => item.id === documentId)
  if (!document) throw new Error('Saved document not found')
  const currentVersions = documentVersionsForDocument(data, documentId, true)
  const nextNumber = Math.max(0, ...currentVersions.map((version) => version.versionNumber)) + 1
  const updatedDocument: Document = {
    ...document,
    content,
    generatedAt: now,
    updatedAt: now,
  }
  const version = buildDocumentVersion(updatedDocument, nextNumber, content, now, notes)
  return {
    data: {
      ...data,
      documents: data.documents.map((item) => item.id === documentId ? updatedDocument : item),
      documentVersions: [version, ...data.documentVersions],
      auditEvents: [...data.auditEvents, auditEvent(document.workspaceId, 'Document', document.id, 'update', `Document ${document.title} saved as version ${nextNumber}`, now)],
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
  const content = buildDocumentMarkdown(data, options)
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
  const result = createDocumentVersion(data, documentId, preview.content, `Regenerated from current source data as version ${nextNumber}`, now)
  return {
    ...result,
    data: {
      ...result.data,
      auditEvents: result.data.auditEvents.map((event) => event.entityType === 'Document' && event.entityId === documentId && event.timestamp === now && event.action === 'update'
        ? { ...event, summary: `Document ${preview.document.title} regenerated as version ${nextNumber}` }
        : event),
    },
  }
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
      auditEvents: [...data.auditEvents, auditEvent(document.workspaceId, 'Document', document.id, 'archive', `Document ${document.title} archived`, now)],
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
    id: uniqueId('pack', `${options.workspaceId}-${options.packType}-${scope.scopeId ?? scope.scopeType}`, now),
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
      auditEvents: [...data.auditEvents, auditEvent(options.workspaceId, 'PackExport', packExport.id, 'export', `Pack ${title} saved`, now)],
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
      auditEvents: [...data.auditEvents, auditEvent(packExport.workspaceId, 'PackExport', packExport.id, 'archive', `Pack ${packExport.title} archived`, now)],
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

function auditEvent(workspaceId: string, entityType: string, entityId: string, action: AuditEvent['action'], summary: string, now: string): AuditEvent {
  return {
    id: uniqueId('audit', `${entityType}-${entityId}`, now),
    workspaceId,
    entityType,
    entityId,
    action,
    timestamp: now,
    actor: 'local user',
    summary,
  }
}

function buildDocumentVersion(document: Document, versionNumber: number, content: string, now: string, notes?: string): DocumentVersion {
  return {
    id: uniqueId('docver', `v${versionNumber}-${document.id}`, now),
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
      auditEvents: [
        ...data.auditEvents,
        auditEvent(document.workspaceId, 'Document', document.id, 'review', `Document ${document.title} ${auditSummary}`, now),
      ],
    },
    document: updatedDocument,
  }
}

function documentOptionsFromSavedDocument(document: Document): DocumentOptions {
  return {
    workspaceId: document.workspaceId,
    scope: document.scopeType as DocumentOptions['scope'],
    scopeId: document.scopeId,
    documentType: document.documentType as DocumentOptions['documentType'],
    detailLevel: 'standard',
    includeRelations: true,
    includeKnownIssues: true,
    includeProcedures: true,
    includeMissingInfo: true,
    includeSupportNotes: true,
    includeNetworkSummary: true,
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

function sourceUpdatedAt(data: LocalFirstData, document: Document) {
  const id = document.scopeId
  if (!id) return data.workspaces.find((workspace) => workspace.id === document.workspaceId)?.updatedAt
  return [
    ...data.assets,
    ...data.users,
    ...data.services,
    ...data.procedures,
    ...data.knownIssues,
    ...data.sites,
    ...data.locations,
    ...data.vendors,
    ...data.licenses,
    ...data.contracts,
    ...data.networkObjects,
  ].find((item) => item.id === id && item.workspaceId === document.workspaceId)?.updatedAt
}

function isDocumentStale(data: LocalFirstData, document: Document) {
  const updatedAt = sourceUpdatedAt(data, document)
  return Boolean(updatedAt && updatedAt > document.generatedAt)
}

function titleCase(value: string) {
  return value.replaceAll('_', ' ').replaceAll('-', ' ').replace(/\b\w/g, (match) => match.toUpperCase())
}

function sentenceLabel(value: string) {
  const normalized = value.replaceAll('_', ' ').replaceAll('-', ' ')
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

function uniqueId(prefix: string, value: string, now: string) {
  return `${prefix}-${value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 52)}-${now.replace(/[^0-9]/g, '').slice(0, 14)}`
}

function hashContent(content: string) {
  let hash = 0
  for (let index = 0; index < content.length; index += 1) {
    hash = ((hash << 5) - hash + content.charCodeAt(index)) | 0
  }
  return Math.abs(hash).toString(36)
}
