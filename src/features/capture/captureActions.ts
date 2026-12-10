import { buildCaptureBulkActions } from './captureBulkActions'
import { buildCaptureConversionActions } from './captureConversionActions'
import { buildCaptureCreateActions } from './captureCreateActions'
import { buildCaptureStatusActions } from './captureStatusActions'
import type { CaptureActionOptions, CaptureUpdateHandler } from './captureActionTypes'

export function buildCaptureActions({
  state,
  activeWorkspace,
  persistWithAudit,
  persistWithAudits,
  setEditor,
  setCaptureConversion,
  setTransientStatus,
}: CaptureActionOptions) {
  const updateCapture: CaptureUpdateHandler = (note, nextNote, action, summary, status = 'Capture updated locally') => {
    persistWithAudit({ ...state, captureNotes: state.captureNotes.map((item) => item.id === note.id ? nextNote : item) }, {
      workspaceId: note.workspaceId,
      entityType: 'CaptureNote',
      entityId: note.id,
      action,
      summary,
    }, status)
  }

  const { addCaptureNote } = buildCaptureCreateActions({
    state,
    activeWorkspace,
    persistWithAudit,
    persistWithAudits,
    setEditor,
    setCaptureConversion,
    setTransientStatus,
  })

  const statusActions = buildCaptureStatusActions({ updateCapture })
  const bulkActions = buildCaptureBulkActions({
    state,
    activeWorkspace,
    persistWithAudit,
    persistWithAudits,
    setEditor,
    setCaptureConversion,
    setTransientStatus,
  })
  const conversionActions = buildCaptureConversionActions({
    state,
    activeWorkspace,
    persistWithAudit,
    persistWithAudits,
    setEditor,
    setCaptureConversion,
    setTransientStatus,
    updateCapture,
  })

  return {
    addCaptureNote,
    ...statusActions,
    ...conversionActions,
    ...bulkActions,
  }
}
