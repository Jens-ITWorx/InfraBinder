import type { CaptureNote } from '../../types'
import {
  appendCaptureToAssetNote,
  appendCaptureToServiceNote,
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
    setEditor({ type: 'procedure', mode: 'create', item: buildProcedureDraftFromCapture(note) })
  }

  const addCaptureAsAssetNote = (note: CaptureNote) => {
    const asset = state.assets.find((item) => item.workspaceId === note.workspaceId && note.linkedObjectIds.includes(item.id) && !item.archivedAt)
    if (!asset) {
      setTransientStatus('Link an asset first')
      return
    }
    const processed = markCaptureProcessed(note)
    const nextAsset = appendCaptureToAssetNote(asset, note)
    persistWithAudits({
      ...state,
      assets: state.assets.map((item) => item.id === asset.id ? nextAsset : item),
      captureNotes: state.captureNotes.map((item) => item.id === note.id ? processed : item),
    }, [
      { workspaceId: note.workspaceId, entityType: 'Asset', entityId: asset.id, action: 'update', summary: `Capture note added to asset ${asset.name}` },
      { workspaceId: note.workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as asset note` },
    ], 'Capture added to asset note')
  }

  const addCaptureAsServiceNote = (note: CaptureNote) => {
    const service = state.services.find((item) => item.workspaceId === note.workspaceId && note.linkedObjectIds.includes(item.id) && !item.archivedAt)
    if (!service) {
      setTransientStatus('Link a service first')
      return
    }
    const processed = markCaptureProcessed(note)
    const nextService = appendCaptureToServiceNote(service, note)
    persistWithAudits({
      ...state,
      services: state.services.map((item) => item.id === service.id ? nextService : item),
      captureNotes: state.captureNotes.map((item) => item.id === note.id ? processed : item),
    }, [
      { workspaceId: note.workspaceId, entityType: 'Service', entityId: service.id, action: 'update', summary: `Capture note added to service ${service.name}` },
      { workspaceId: note.workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as service note` },
    ], 'Capture added to service note')
  }

  const addCaptureAsLocationNote = (note: CaptureNote) => {
    const location = state.locations.find((item) => item.workspaceId === note.workspaceId && note.linkedObjectIds.includes(item.id) && !item.archivedAt)
    if (!location) {
      setTransientStatus('Link a location first')
      return
    }
    const now = new Date().toISOString()
    const processed = markCaptureProcessed(note, now)
    const nextLocation = {
      ...location,
      notes: `${location.notes?.trim() ? `${location.notes.trim()}\n\n` : ''}Captured note: ${note.rawText}`,
      updatedAt: now,
    }
    persistWithAudits({
      ...state,
      locations: state.locations.map((item) => item.id === location.id ? nextLocation : item),
      captureNotes: state.captureNotes.map((item) => item.id === note.id ? processed : item),
    }, [
      { workspaceId: note.workspaceId, entityType: 'Location', entityId: location.id, action: 'update', summary: `Capture note added to location ${location.name}` },
      { workspaceId: note.workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as location note` },
    ], 'Capture added to location note')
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
    addCaptureAsAssetNote,
    addCaptureAsLocationNote,
    addCaptureAsNetworkNote: (note: CaptureNote) => convertCaptureOutput(note, { type: 'network_note' }, 'Capture added to network note'),
    addCaptureAsServiceNote,
    addCaptureAsVendorNote: (note: CaptureNote) => convertCaptureOutput(note, { type: 'vendor_note' }, 'Capture added to vendor note'),
    convertCaptureToKnownIssue,
    convertCaptureToProcedure,
    createCaptureDocumentDraft: (note: CaptureNote) => convertCaptureOutput(note, { type: 'document_draft' }, 'Capture saved as document draft'),
    markCaptureAsReviewReminder,
  }
}
