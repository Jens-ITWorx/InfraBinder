import type { Attachment, AttachmentCategory, AttachmentLinkedObjectType } from '../types'
import { containsSecretValue } from './secretPatterns'
import type { LocalFirstData } from '../types/dataContracts'

export const attachmentCategories: AttachmentCategory[] = [
  'asset_photo',
  'screenshot',
  'manual',
  'warranty',
  'network_diagram',
  'config_export',
  'contract',
  'other',
]

export const attachmentLinkedObjectTypes: AttachmentLinkedObjectType[] = [
  'workspace',
  'site',
  'location',
  'asset',
  'user',
  'service',
  'procedure',
  'knownIssue',
  'captureNote',
  'document',
  'vendor',
  'license',
  'contract',
  'networkObject',
  'rack',
]

const largeFileThreshold = 5 * 1024 * 1024
const executablePattern = /\.(exe|msi|bat|cmd|ps1|sh|jar|scr|com)$/i

export type AttachmentValidationResult = {
  errors: string[]
  warnings: string[]
}

export type AttachmentEvidenceState = {
  isImage: boolean
  hasLocalBlobReference: boolean
  blobWarning?: string
}

export function attachmentEvidenceState(attachment: Attachment): AttachmentEvidenceState {
  const hasLocalBlobReference = Boolean(attachment.storageRef || attachment.blobDataUrl)
  return {
    isImage: attachment.fileType.startsWith('image/'),
    hasLocalBlobReference,
    blobWarning: hasLocalBlobReference ? undefined : 'Attachment file data is not available in this browser; metadata remains available.',
  }
}

export function validateAttachmentDraft(draft: Partial<Attachment>, data: LocalFirstData, workspaceId: string): AttachmentValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!draft.workspaceId || draft.workspaceId !== workspaceId) errors.push('Workspace is required and must match the active workspace.')
  if (!draft.linkedObjectType || !attachmentLinkedObjectTypes.includes(draft.linkedObjectType)) errors.push('Linked object type is required.')
  if (!draft.linkedObjectId) errors.push('Linked object is required.')
  if (!draft.fileName?.trim()) errors.push('File name is required.')
  if (!draft.category || !attachmentCategories.includes(draft.category)) errors.push('Category is required.')

  if (draft.linkedObjectType && draft.linkedObjectId && !linkedObjectExists(data, workspaceId, draft.linkedObjectType, draft.linkedObjectId)) {
    errors.push('Linked object must exist inside the active workspace.')
  }

  if (containsSecretValue(draft.fileName) || containsSecretValue(draft.description)) {
    errors.push('The name or description looks like it holds a password or key. Keep that in your password manager and refer to it here.')
  }

  if ((draft.fileSize ?? 0) > largeFileThreshold) {
    warnings.push('This is a large file. It is stored locally in browser storage and may affect backup size or browser quota.')
  }

  if (draft.fileName && executablePattern.test(draft.fileName)) {
    warnings.push('Executable or script-like files should not be stored as support evidence unless you have reviewed the risk.')
  }

  return { errors, warnings }
}

export function filterAttachmentsForObject(
  data: Pick<LocalFirstData, 'attachments'>,
  workspaceId: string,
  linkedObjectType: AttachmentLinkedObjectType,
  linkedObjectId: string,
) {
  return (data.attachments ?? []).filter((attachment) =>
    attachment.workspaceId === workspaceId
    && attachment.linkedObjectType === linkedObjectType
    && attachment.linkedObjectId === linkedObjectId
    && !attachment.archivedAt,
  )
}

export function filterAttachmentsForWorkspace(data: Pick<LocalFirstData, 'attachments'>, workspaceId: string) {
  return (data.attachments ?? []).filter((attachment) => attachment.workspaceId === workspaceId && !attachment.archivedAt)
}

export function archiveAttachment(attachment: Attachment, now = new Date().toISOString()): Attachment {
  return {
    ...attachment,
    archivedAt: now,
    updatedAt: now,
  }
}

export function attachmentMetadataForExport(attachment: Attachment): Attachment {
  const { blobDataUrl: _blobDataUrl, ...metadata } = attachment
  return metadata
}

export function attachmentCategoryLabel(category: AttachmentCategory) {
  return category.replaceAll('_', ' ')
}

export function linkedObjectExists(data: LocalFirstData, workspaceId: string, type: AttachmentLinkedObjectType, id: string) {
  if (type === 'workspace') return data.workspaces.some((workspace) => workspace.id === id && workspace.id === workspaceId && !workspace.archivedAt)
  if (type === 'site') return data.sites.some((site) => site.id === id && site.workspaceId === workspaceId && !site.archivedAt)
  if (type === 'location') return data.locations.some((location) => location.id === id && location.workspaceId === workspaceId && !location.archivedAt)
  if (type === 'asset') return data.assets.some((asset) => asset.id === id && asset.workspaceId === workspaceId && !asset.archivedAt)
  if (type === 'user') return data.users.some((user) => user.id === id && user.workspaceId === workspaceId && !user.archivedAt)
  if (type === 'service') return data.services.some((service) => service.id === id && service.workspaceId === workspaceId && !service.archivedAt)
  if (type === 'procedure') return data.procedures.some((procedure) => procedure.id === id && procedure.workspaceId === workspaceId && !procedure.archivedAt)
  if (type === 'knownIssue') return data.knownIssues.some((issue) => issue.id === id && issue.workspaceId === workspaceId && !issue.archivedAt)
  if (type === 'captureNote') return data.captureNotes.some((note) => note.id === id && note.workspaceId === workspaceId && !note.archivedAt)
  if (type === 'document') return data.documents.some((document) => document.id === id && document.workspaceId === workspaceId && !document.archivedAt)
  if (type === 'vendor') return data.vendors.some((vendor) => vendor.id === id && vendor.workspaceId === workspaceId && !vendor.archivedAt)
  if (type === 'license') return data.licenses.some((license) => license.id === id && license.workspaceId === workspaceId && !license.archivedAt)
  if (type === 'contract') return data.contracts.some((contract) => contract.id === id && contract.workspaceId === workspaceId && !contract.archivedAt)
  if (type === 'rack') return data.racks.some((rack) => rack.id === id && rack.workspaceId === workspaceId && !rack.archivedAt)
  return data.networkObjects.some((item) => item.id === id && item.workspaceId === workspaceId && !item.archivedAt)
}
