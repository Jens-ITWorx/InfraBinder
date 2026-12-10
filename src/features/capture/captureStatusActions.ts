import type { CaptureNote, CaptureStatus } from '../../types'
import {
  captureTitle,
  markCaptureDismissed,
  markCaptureProcessed,
  markCaptureStatus,
} from '../../lib/capture'
import type { CaptureUpdateHandler } from './captureActionTypes'

export function buildCaptureStatusActions({
  updateCapture,
}: {
  updateCapture: CaptureUpdateHandler
}) {
  const linkCaptureObject = (note: CaptureNote, objectId: string) => {
    if (!objectId) return
    const nextNote = {
      ...note,
      linkedObjectIds: [...new Set([...note.linkedObjectIds, objectId])],
      updatedAt: new Date().toISOString(),
    }
    updateCapture(note, nextNote, 'capture_update', `Capture note ${captureTitle(note)} linked to object ${objectId}`)
  }

  const markCaptureProcessedAction = (note: CaptureNote) => {
    updateCapture(note, markCaptureProcessed(note), 'capture_processed', `Capture note ${captureTitle(note)} marked processed`, 'Capture marked processed')
  }

  const setCaptureTriageStatus = (note: CaptureNote, status: CaptureStatus) => {
    updateCapture(note, markCaptureStatus(note, status), 'capture_update', `Capture note ${captureTitle(note)} moved to ${status.replaceAll('_', ' ')}`, `Capture moved to ${status.replaceAll('_', ' ')}`)
  }

  const dismissCapture = (note: CaptureNote) => {
    updateCapture(note, markCaptureDismissed(note), 'capture_dismissed', `Capture note ${captureTitle(note)} dismissed`, 'Capture dismissed')
  }

  return {
    dismissCapture,
    linkCaptureObject,
    markCaptureProcessedAction,
    setCaptureTriageStatus,
  }
}
