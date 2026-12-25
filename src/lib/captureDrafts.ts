import type { Attachment, AttachmentCategory, CaptureNote, Document, DocumentVersion, KnownIssue, Procedure } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { captureTitle } from './captureText'
import { newRecordId } from './recordIds'
import { describeLinkedObject } from './workspaceFormatting'

export function buildKnownIssueDraftFromCapture(note: CaptureNote, now = new Date().toISOString()): KnownIssue {
  return {
    id: newRecordId('ki', note.workspaceId),
    workspaceId: note.workspaceId,
    title: captureTitle(note),
    linkedObjectIds: note.linkedObjectIds,
    symptoms: note.rawText,
    impact: 'Captured support note needs impact assessment.',
    workaround: '',
    permanentFix: '',
    status: 'investigating',
    procedureIds: [],
    lastObserved: now,
    createdAt: now,
    updatedAt: now,
  }
}

export function buildProcedureDraftFromCapture(data: LocalFirstData, note: CaptureNote, now = new Date().toISOString()): Procedure {
  return {
    id: newRecordId('proc', note.workspaceId),
    workspaceId: note.workspaceId,
    title: captureTitle(note),
    category: 'Captured draft',
    purpose: `Refine this captured note into a repeatable procedure: ${note.rawText}`,
    whenToUse: note.rawText,
    requirements: [],
    steps: [`Review capture note: ${note.rawText}`],
    verification: '',
    escalation: '',
    relatedAssetIds: note.linkedObjectIds.filter((id) => data.assets.some((item) => item.id === id)),
    relatedServiceIds: note.linkedObjectIds.filter((id) => data.services.some((item) => item.id === id)),
    qualityScore: 0,
    missingFields: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function buildCaptureAttachmentDraft(
  note: CaptureNote,
  file: Pick<File, 'name' | 'type' | 'size'>,
  category: AttachmentCategory,
  description: string,
  storageRef: string,
  now = new Date().toISOString(),
): Attachment {
  const id = storageRef.startsWith('attachment:') ? storageRef.replace('attachment:', '') : `att-${note.id}-${Date.parse(now)}`
  return {
    id,
    workspaceId: note.workspaceId,
    linkedObjectType: 'captureNote',
    linkedObjectId: note.id,
    fileName: file.name,
    fileType: file.type || 'application/octet-stream',
    fileSize: file.size,
    description: description.trim(),
    category,
    storageRef,
    createdAt: now,
    updatedAt: now,
  }
}

export function buildCaptureDocumentDraft(data: LocalFirstData, note: CaptureNote, now: string): Document {
  const title = `Capture Draft - ${captureTitle(note)}`
  return {
    id: `doc-${note.workspaceId}-${Date.parse(now)}-${note.id}`,
    workspaceId: note.workspaceId,
    title,
    type: 'capture-draft',
    scope: 'capture',
    status: 'draft',
    documentType: 'capture-draft',
    scopeType: 'capture',
    scopeId: note.id,
    content: [
      `# ${title}`,
      '',
      `Workspace: ${describeLinkedObject(data, note.workspaceId)}`,
      'Scope: current workspace data only',
      `Generated at: ${now}`,
      'Data source: local-first browser data',
      '',
      '## Capture Summary',
      '',
      note.rawText,
      '',
      '## Linked Context',
      '',
      note.linkedObjectIds.length
        ? note.linkedObjectIds.map((id) => `- ${describeLinkedObject(data, id)}`).join('\n')
        : '- No linked objects yet',
      '',
      '## Next Actions',
      '',
      '- Review the raw note for accuracy.',
      '- Refine customer-facing wording before approval.',
      '- Link or attach supporting evidence where useful.',
    ].join('\n'),
    generatedAt: now,
    sourceVersion: 'capture-inbox-v1.11.2',
    relatedObjectIds: [note.id, ...note.linkedObjectIds],
    createdAt: now,
    updatedAt: now,
  }
}

export function buildCaptureDocumentVersion(document: Document, now: string): DocumentVersion {
  return {
    id: `docver-${document.id}-v1`,
    workspaceId: document.workspaceId,
    documentId: document.id,
    versionNumber: 1,
    content: document.content,
    createdAt: now,
    createdBy: 'local user',
    sourceScope: `${document.scopeType}:${document.scopeId ?? 'workspace'}`,
    notes: 'Initial capture draft',
  }
}
