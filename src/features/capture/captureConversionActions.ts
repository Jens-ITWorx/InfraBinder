import type { CaptureNote } from '../../types'
import {
  applyCaptureOutputConversion,
  type CaptureOutputConversion,
  buildKnownIssueDraftFromCapture,
  buildProcedureDraftFromCapture,
  captureTitle,
  markCaptureProcessed,
} from '../../lib/capture'
import {
  getEntityName,
  markNeedsReview,
  type ReviewableEntity,
} from '../../lib/lifecycle'
import type { LocalFirstData } from '../../types/dataContracts'
import { findReviewTarget } from './captureHelpers'
import type { CaptureActionOptions, CaptureUpdateHandler } from './captureActionTypes'

export function buildCaptureConversionActions({
  state,
  activeWorkspace,
  persistWithAudits,
  setEditor,
  setCaptureConversion,
  setTransientStatus,
  updateCapture,
}: CaptureActionOptions & {
  updateCapture: CaptureUpdateHandler
}) {
  const convertCaptureToKnownIssue = (note: CaptureNote) => {
    setCaptureConversion({ captureId: note.id, target: 'knownIssue' })
    setEditor({ type: 'knownIssue', mode: 'create', item: buildKnownIssueDraftFromCapture(note) })
  }

  const convertCaptureToProcedure = (note: CaptureNote) => {
    setCaptureConversion({ captureId: note.id, target: 'procedure' })
    setEditor({ type: 'procedure', mode: 'create', item: buildProcedureDraftFromCapture(state, note) })
  }

  const markCaptureAsReviewReminder = (note: CaptureNote) => {
    const target = findReviewTarget(state, note)
    if (!target) {
      updateCapture(note, { ...note, captureType: 'review_reminder', suggestedTargetType: 'review', updatedAt: new Date().toISOString() }, 'capture_update', `Capture note ${captureTitle(note)} marked as review reminder`)
      return
    }
    const now = new Date().toISOString()
    const processed = markCaptureProcessed({ ...note, captureType: 'review_reminder', suggestedTargetType: 'review' }, now)
    const current = state[target.collection] as unknown as ReviewableEntity[]
    persistWithAudits({
      ...state,
      [target.collection]: current.map((item) => item.id === target.item.id ? markNeedsReview(item, now) : item),
      captureNotes: state.captureNotes.map((item) => item.id === note.id ? processed : item),
    } as LocalFirstData, [
      { workspaceId: note.workspaceId, entityType: target.entityType, entityId: target.item.id, action: 'review', summary: `${target.entityType} ${getEntityName(target.item)} marked as needs review from capture` },
      { workspaceId: note.workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as review reminder` },
    ], 'Review reminder processed')
  }

  const convertCaptureOutput = (note: CaptureNote, output: CaptureOutputConversion, successStatus: string) => {
    const result = applyCaptureOutputConversion(state, activeWorkspace.id, note.id, output)
    if (result.skipped) {
      setTransientStatus(result.reason ?? 'Capture could not be converted')
      return
    }
    persistWithAudits(result.data, result.events, successStatus)
  }

  return {
    addCaptureAsAssetNote: (note: CaptureNote) => convertCaptureOutput(note, { type: 'asset_note' }, 'Capture added to asset note'),
    addCaptureAsLocationNote: (note: CaptureNote) => convertCaptureOutput(note, { type: 'location_note' }, 'Capture added to location note'),
    addCaptureAsNetworkNote: (note: CaptureNote) => convertCaptureOutput(note, { type: 'network_note' }, 'Capture added to network note'),
    addCaptureAsServiceNote: (note: CaptureNote) => convertCaptureOutput(note, { type: 'service_note' }, 'Capture added to service note'),
    addCaptureAsVendorNote: (note: CaptureNote) => convertCaptureOutput(note, { type: 'vendor_note' }, 'Capture added to vendor note'),
    convertCaptureToKnownIssue,
    convertCaptureToProcedure,
    createCaptureDocumentDraft: (note: CaptureNote) => convertCaptureOutput(note, { type: 'document_draft' }, 'Capture saved as document draft'),
    markCaptureAsReviewReminder,
  }
}
