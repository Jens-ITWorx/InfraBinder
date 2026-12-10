import {
  applyCaptureBulkAction,
  type CaptureBulkAction,
  captureTitle,
} from '../../lib/capture'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { CaptureActionOptions } from './captureActionTypes'

export function buildCaptureBulkActions({
  state,
  activeWorkspace,
  persistWithAudits,
  setTransientStatus,
}: CaptureActionOptions) {
  const applyBulkCaptureAction = (ids: string[], action: CaptureBulkAction) => {
    const selectedIds = [...new Set(ids)].filter(Boolean)
    if (!selectedIds.length) {
      setTransientStatus('Select captures first')
      return
    }
    const result = applyCaptureBulkAction(state, activeWorkspace.id, selectedIds, action)
    const eventAction = action.type === 'dismiss' ? 'capture_dismissed' : action.type === 'process_as_notes' ? 'capture_processed' : 'capture_update'
    const actionLabel = action.type.replaceAll('_', ' ')
    const events = result.updatedIds.map((id) => {
      const note = result.data.captureNotes.find((item) => item.id === id)
      return {
        workspaceId: activeWorkspace.id,
        entityType: 'CaptureNote',
        entityId: id,
        action: eventAction,
        summary: `Capture note ${note ? captureTitle(note) : id} bulk ${actionLabel}`,
      } satisfies AuditEventInput
    })
    if (!result.updatedIds.length) {
      setTransientStatus(`No selected captures could be updated; ${result.skippedIds.length} skipped`)
      return
    }
    persistWithAudits(
      result.data,
      events,
      `${result.updatedIds.length} capture${result.updatedIds.length === 1 ? '' : 's'} updated${result.skippedIds.length ? `; ${result.skippedIds.length} skipped` : ''}`,
    )
  }

  return { applyBulkCaptureAction }
}
