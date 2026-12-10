import type { Attachment, AuditEvent, CaptureNote, Document, DocumentVersion, IpAddressRecord, Location, NetworkObject, PackExport, Rack, RackUnit, Site, Template } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { normalizeCaptureStatus } from './capture'
import type { Entity } from './repositoryTypes'

export function normalizeEntity<T extends Entity>(entity: T, now: string): T {
  const record = entity as T & { createdAt?: string; updatedAt?: string }
  return {
    ...record,
    createdAt: record.createdAt ?? now,
    updatedAt: record.updatedAt ?? record.createdAt ?? now,
  }
}

export function normalizeAuditEvent(event: AuditEvent, now: string): AuditEvent {
  return {
    id: event.id ?? `audit-import-${Date.now()}`,
    workspaceId: event.workspaceId ?? 'unknown',
    entityType: event.entityType ?? 'Unknown',
    entityId: event.entityId ?? 'unknown',
    action: event.action ?? 'import',
    timestamp: event.timestamp ?? now,
    actor: 'local user',
    summary: String(event.summary ?? 'Imported audit event').replace(/\b(password|secret|token|api\s*key|apikey|private\s*key)\b/gi, '[redacted]'),
  }
}

export function normalizeCaptureDefaults(note: CaptureNote): CaptureNote {
  const legacy = note as CaptureNote & {
    rawNote?: string
    suggestedType?: string
    possibleLinkedObjectId?: string
  }
  const rawText = note.rawText ?? legacy.rawNote ?? ''
  const linkedObjectIds = note.linkedObjectIds ?? (legacy.possibleLinkedObjectId ? [legacy.possibleLinkedObjectId] : [])
  const captureType = note.captureType ?? legacyCaptureType(legacy.suggestedType, rawText)
  return {
    ...note,
    rawText,
    captureType,
    status: normalizeCaptureStatus(note.status),
    linkedObjectIds,
    suggestedTargetType: note.suggestedTargetType ?? legacyTargetType(legacy.suggestedType, captureType),
  }
}

export function normalizeReviewDefaults<T extends { reviewStatus?: string; reviewIntervalDays?: number }>(entity: T): T {
  return {
    ...entity,
    reviewStatus: entity.reviewStatus ?? 'unknown',
    reviewIntervalDays: entity.reviewIntervalDays ?? 90,
  }
}

export function normalizeSiteDefaults(site: Site): Site {
  return {
    ...site,
    primaryContact: site.primaryContact ?? '',
    assetIds: site.assetIds ?? [],
    serviceIds: site.serviceIds ?? [],
    qualityScore: site.qualityScore ?? 0,
    missingFields: site.missingFields ?? [],
  }
}

export function normalizeLocationDefaults(location: Location): Location {
  return {
    ...location,
    floor: location.floor ?? '',
    room: location.room ?? '',
    assetIds: location.assetIds ?? [],
    serviceIds: location.serviceIds ?? [],
    knownIssueIds: location.knownIssueIds ?? [],
    procedureIds: location.procedureIds ?? [],
    qualityScore: location.qualityScore ?? 0,
    missingFields: location.missingFields ?? [],
  }
}

export function normalizeNetworkObjectDefaults(item: NetworkObject): NetworkObject {
  return {
    ...item,
    description: item.description ?? '',
    status: item.status ?? 'unknown',
    linkedAssetIds: item.linkedAssetIds ?? [],
    linkedServiceIds: item.linkedServiceIds ?? [],
    linkedLocationIds: item.linkedLocationIds ?? [],
    linkedVendorIds: item.linkedVendorIds ?? [],
    linkedContractIds: item.linkedContractIds ?? [],
    linkedKnownIssueIds: item.linkedKnownIssueIds ?? [],
    notes: item.notes ?? '',
  }
}

export function normalizeIpAddressRecordDefaults(item: IpAddressRecord): IpAddressRecord {
  return {
    ...item,
    status: item.status ?? 'unknown',
    linkedServiceIds: item.linkedServiceIds ?? [],
    notes: item.notes ?? '',
  }
}

export function normalizeRackDefaults(item: Rack): Rack {
  return {
    ...item,
    siteId: item.siteId ?? '',
    locationId: item.locationId ?? '',
    heightU: Number(item.heightU ?? 42),
    notes: item.notes ?? '',
    tagIds: item.tagIds ?? [],
  }
}

export function normalizeRackUnitDefaults(item: RackUnit): RackUnit {
  return {
    ...item,
    workspaceId: item.workspaceId ?? '',
    rackId: item.rackId ?? '',
    unit: Number(item.unit ?? 1),
    linkedAssetId: item.linkedAssetId ?? '',
    label: item.label ?? '',
    notes: item.notes ?? '',
  }
}

export function normalizeAttachmentDefaults(attachment: Attachment): Attachment {
  return {
    ...attachment,
    fileType: attachment.fileType ?? 'application/octet-stream',
    fileSize: Number(attachment.fileSize ?? 0),
    description: attachment.description ?? '',
    category: attachment.category ?? 'other',
    storageRef: attachment.storageRef ?? `attachment:${attachment.id}`,
  }
}

export function normalizeDocumentDefaults(document: Document): Document {
  return {
    ...document,
    documentType: document.documentType ?? document.type ?? 'document',
    scopeType: document.scopeType ?? document.scope ?? 'workspace',
    generatedAt: document.generatedAt ?? document.createdAt ?? new Date().toISOString(),
    status: document.status ?? (document.archivedAt ? 'archived' : 'generated'),
    sourceVersion: document.sourceVersion ?? 'local-first-import',
    relatedObjectIds: document.relatedObjectIds ?? (document.scopeId ? [document.scopeId] : []),
    type: document.type ?? document.documentType ?? 'document',
    scope: document.scope ?? document.scopeType ?? 'workspace',
  }
}

export function normalizeDocumentVersionDefaults(version: DocumentVersion): DocumentVersion {
  return {
    ...version,
    versionNumber: Number(version.versionNumber ?? 1),
    content: version.content ?? '',
    createdAt: version.createdAt ?? new Date().toISOString(),
    createdBy: version.createdBy ?? 'local user',
    sourceScope: version.sourceScope ?? 'workspace',
  }
}

export function ensureDocumentVersions(data: LocalFirstData): DocumentVersion[] {
  const versions = [...data.documentVersions]
  const versionKeys = new Set(versions.map((version) => version.documentId))
  data.documents.forEach((document) => {
    if (versionKeys.has(document.id)) return
    versions.push({
      id: `docver-${document.id}-v1`,
      workspaceId: document.workspaceId,
      documentId: document.id,
      versionNumber: 1,
      content: document.content,
      createdAt: document.generatedAt ?? document.createdAt,
      createdBy: 'local user',
      sourceScope: `${document.scopeType}:${document.scopeId ?? document.workspaceId}`,
      sourceHash: hashContent(document.content),
      notes: 'Initial saved document version',
    })
  })
  return versions
}

export function normalizePackExportDefaults(packExport: PackExport): PackExport {
  return {
    ...packExport,
    fileNames: packExport.fileNames ?? [],
    generatedAt: packExport.generatedAt ?? packExport.createdAt ?? new Date().toISOString(),
    scopeType: packExport.scopeType ?? 'workspace',
    metadata: {
      includedCount: Number(packExport.metadata?.includedCount ?? packExport.fileNames?.length ?? 0),
      excludedCount: Number(packExport.metadata?.excludedCount ?? 0),
      folderName: packExport.metadata?.folderName,
      scopeLabel: packExport.metadata?.scopeLabel,
    },
  }
}

export function normalizeTemplateDefaults(template: Template): Template {
  return {
    ...template,
    version: template.version ?? '1.0',
    tags: template.tags ?? [],
    content: template.content ?? {},
    isBuiltIn: Boolean(template.isBuiltIn),
    noCustomerData: true,
  }
}

function legacyCaptureType(suggestedType: string | undefined, rawText: string): CaptureNote['captureType'] {
  if (suggestedType === 'Known Issue') return 'known_issue_candidate'
  if (suggestedType === 'Procedure') return 'procedure_idea'
  if (/\b(backup|restore)\b/i.test(rawText)) return 'review_reminder'
  if (/\b(location|site|rack|room)\b/i.test(rawText)) return 'location_note'
  if (suggestedType === 'Asset' || suggestedType === 'User') return 'asset_info'
  return 'raw_note'
}

function legacyTargetType(suggestedType: string | undefined, captureType: CaptureNote['captureType']): CaptureNote['suggestedTargetType'] {
  if (suggestedType === 'Known Issue') return 'known_issue'
  if (suggestedType === 'Procedure') return 'procedure'
  if (suggestedType === 'User') return 'user'
  if (suggestedType === 'Asset') return 'asset'
  if (captureType === 'review_reminder') return 'review'
  return undefined
}

function hashContent(content: string) {
  let hash = 0
  for (let index = 0; index < content.length; index += 1) {
    hash = ((hash << 5) - hash + content.charCodeAt(index)) | 0
  }
  return Math.abs(hash).toString(36)
}
