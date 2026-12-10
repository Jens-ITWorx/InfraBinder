import type { CaptureNote } from '../../types'
import {
  buildCaptureAttachmentDraft,
  buildCaptureSuggestions,
  captureTitle,
  validateCaptureDraft,
} from '../../lib/capture'
import { validateAttachmentDraft } from '../../lib/attachments'
import { saveAttachmentFileBlob } from '../../lib/attachmentBlobStore'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { AddCaptureNoteAction, CaptureActionOptions } from './captureActionTypes'

export function buildCaptureCreateActions({
  state,
  activeWorkspace,
  persistWithAudit,
  persistWithAudits,
  setTransientStatus,
}: CaptureActionOptions): { addCaptureNote: AddCaptureNoteAction } {
  const addCaptureNote: AddCaptureNoteAction = (input) => {
    const now = new Date().toISOString()
    const captureId = `cap-${Date.now()}`
    const suggestions = buildCaptureSuggestions(state, activeWorkspace.id, input.rawText)
    const draft: CaptureNote = {
      id: captureId,
      workspaceId: activeWorkspace.id,
      title: input.title?.trim() || undefined,
      rawText: input.rawText,
      captureType: input.captureType || suggestions.captureType,
      status: 'inbox',
      linkedObjectIds: [...new Set([...suggestions.linkedObjectIds, ...input.linkedObjectIds])],
      suggestedTargetType: suggestions.suggestedTargetType,
      createdAt: now,
      updatedAt: now,
    }
    const validation = validateCaptureDraft(draft, state, activeWorkspace.id)
    if (Object.keys(validation.errors).length) {
      setTransientStatus(Object.values(validation.errors)[0], 2400)
      return
    }
    const nextNote = validation.value as CaptureNote
    const captureEvent: AuditEventInput = {
      workspaceId: nextNote.workspaceId,
      entityType: 'CaptureNote',
      entityId: nextNote.id,
      action: 'capture_create',
      summary: `Capture note ${captureTitle(nextNote)} created`,
    }
    if (!input.attachmentFile) {
      persistWithAudit({ ...state, captureNotes: [nextNote, ...state.captureNotes] }, captureEvent, 'Capture saved locally')
      return
    }
    saveAttachmentFileBlob(`att-${captureId}`, input.attachmentFile).then((record) => {
      const attachment = buildCaptureAttachmentDraft(
        nextNote,
        input.attachmentFile!,
        input.attachmentCategory ?? 'screenshot',
        input.attachmentDescription ?? '',
        record.storageRef,
        now,
      )
      const nextDataWithCapture = { ...state, captureNotes: [nextNote, ...state.captureNotes] }
      const attachmentValidation = validateAttachmentDraft(attachment, nextDataWithCapture, activeWorkspace.id)
      if (attachmentValidation.errors.length) {
        persistWithAudit(nextDataWithCapture, captureEvent, attachmentValidation.errors[0])
        return
      }
      persistWithAudits({
        ...nextDataWithCapture,
        attachments: [attachment, ...state.attachments],
      }, [
        captureEvent,
        {
          workspaceId: attachment.workspaceId,
          entityType: 'Attachment',
          entityId: attachment.id,
          action: 'create',
          summary: `Attachment ${attachment.fileName} added to capture`,
        },
      ], attachmentValidation.warnings[0] ?? 'Capture saved with evidence')
    }).catch(() => {
      persistWithAudit({ ...state, captureNotes: [nextNote, ...state.captureNotes] }, captureEvent, 'Capture saved; attachment could not be read locally')
    })
  }

  return { addCaptureNote }
}
