import { saveAttachmentFileBlob } from '../../lib/attachmentBlobStore'
import { buildCaptureSave } from '../../lib/captureCreate'
import type { AddCaptureNoteAction, CaptureActionOptions } from './captureActionTypes'

export function buildCaptureCreateActions({
  state,
  activeWorkspace,
  persistWithAudits,
}: Pick<CaptureActionOptions, 'state' | 'activeWorkspace' | 'persistWithAudits'>): { addCaptureNote: AddCaptureNoteAction } {
  const addCaptureNote: AddCaptureNoteAction = async (input) => {
    const save = buildCaptureSave(state, activeWorkspace.id, input)
    if ('error' in save) return { saved: false, reason: save.error }
    if (save.attachmentId && input.attachmentFile) {
      try {
        await saveAttachmentFileBlob(save.attachmentId, input.attachmentFile)
      } catch {
        return { saved: false, reason: 'This browser could not store the file, so nothing was saved. Remove the file or choose a smaller one.' }
      }
    }
    persistWithAudits(save.next, save.events, save.message)
    return { saved: true }
  }

  return { addCaptureNote }
}
