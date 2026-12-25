import type { CaptureNote } from '../types'
import type { QuickCaptureInput } from '../types/captureContracts'
import type { LocalFirstData } from '../types/dataContracts'
import { attachmentStorageRef } from './attachmentBlobStore'
import { validateAttachmentDraft } from './attachments'
import { buildCaptureAttachmentDraft } from './captureDrafts'
import { buildCaptureSuggestions } from './captureSuggestions'
import { captureTitle } from './captureText'
import { validateCaptureDraft } from './captureValidation'
import type { AuditEventInput } from './lifecycle'
import { newRecordId } from './recordIds'

export type CaptureSave = { next: LocalFirstData; events: AuditEventInput[]; message: string; attachmentId?: string }

/** Checks note and evidence together, so a refusal leaves nothing half saved. */
export function buildCaptureSave(data: LocalFirstData, workspaceId: string, input: QuickCaptureInput): CaptureSave | { error: string } {
  const now = new Date().toISOString()
  const suggestions = buildCaptureSuggestions(data, workspaceId, input.rawText)
  const validation = validateCaptureDraft({
    id: newRecordId('cap', workspaceId),
    title: input.title?.trim() || undefined,
    rawText: input.rawText,
    captureType: input.captureType || suggestions.captureType,
    status: 'inbox',
    linkedObjectIds: input.linkedObjectIds,
    suggestedTargetType: suggestions.suggestedTargetType === 'asset' && !input.linkedObjectIds.length ? undefined : suggestions.suggestedTargetType,
    createdAt: now,
    updatedAt: now,
  }, data, workspaceId)
  const [error] = Object.values(validation.errors)
  if (error) return { error }

  const note = validation.value as CaptureNote
  const next = { ...data, captureNotes: [note, ...data.captureNotes] }
  const events: AuditEventInput[] = [{ workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_create', summary: `Capture note ${captureTitle(note)} created` }]
  if (!input.attachmentFile) return { next, events, message: 'Capture saved locally' }

  const attachmentId = `att-${note.id}`
  const attachment = buildCaptureAttachmentDraft(note, input.attachmentFile, input.attachmentCategory ?? 'screenshot', input.attachmentDescription ?? '', attachmentStorageRef(attachmentId), now)
  const { errors, warnings } = validateAttachmentDraft(attachment, next, workspaceId)
  if (errors.length) return { error: errors[0] }
  return {
    next: { ...next, attachments: [attachment, ...data.attachments] },
    events: [...events, { workspaceId, entityType: 'Attachment', entityId: attachmentId, action: 'create', summary: `Attachment ${attachment.fileName} added to capture` }],
    message: warnings[0] ?? 'Capture saved with evidence',
    attachmentId,
  }
}
