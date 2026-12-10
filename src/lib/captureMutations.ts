import type { Asset, CaptureNote, CaptureStatus, Service } from '../types'
import type { CaptureConversionState } from '../types/captureContracts'
import type { LocalFirstData } from '../types/dataContracts'
import type { AuditEventInput } from './lifecycle'
import { normalizeCaptureStatus } from './captureStatus'
import { appendCapturedText, captureTitle } from './captureText'
import type { CaptureBulkAction, CaptureBulkActionResult } from './captureTypes'
import { sanitizeCaptureLinkedObjectIds } from './captureValidation'

export function appendCaptureToAssetNote(asset: Asset, note: CaptureNote): Asset {
  return { ...asset, notes: appendCapturedText(asset.notes, note.rawText), updatedAt: new Date().toISOString() }
}

export function appendCaptureToServiceNote(service: Service, note: CaptureNote): Service {
  return { ...service, notes: appendCapturedText(service.notes, note.rawText), updatedAt: new Date().toISOString() }
}

export function markCaptureProcessed<T extends CaptureNote>(note: T, now = new Date().toISOString()): T {
  return markCaptureStatus(note, 'processed', now)
}

export function markCaptureDismissed<T extends CaptureNote>(note: T, now = new Date().toISOString()): T {
  return markCaptureStatus(note, 'dismissed', now)
}

export function markCaptureStatus<T extends CaptureNote>(note: T, status: CaptureStatus, now = new Date().toISOString()): T {
  const nextStatus = normalizeCaptureStatus(status)
  const { processedAt: _processedAt, ...withoutProcessedAt } = note
  if (nextStatus === 'processed') return { ...note, status: nextStatus, processedAt: now, updatedAt: now }
  if (nextStatus === 'dismissed') return { ...note, status: nextStatus, processedAt: note.processedAt ?? now, updatedAt: now }
  return { ...withoutProcessedAt, status: nextStatus, updatedAt: now } as T
}

export function applyCaptureBulkAction(
  data: LocalFirstData,
  workspaceId: string,
  ids: string[],
  action: CaptureBulkAction,
  now = new Date().toISOString(),
): CaptureBulkActionResult {
  const selected = new Set(ids)
  const updatedIds: string[] = []
  const skippedIds: string[] = []
  let next = data

  const updateNotes = (updater: (note: CaptureNote) => CaptureNote | null) => {
    next = {
      ...next,
      captureNotes: next.captureNotes.map((note) => {
        if (!selected.has(note.id)) return note
        if (note.workspaceId !== workspaceId || note.archivedAt) {
          skippedIds.push(note.id)
          return note
        }
        const updated = updater(note)
        if (!updated) {
          skippedIds.push(note.id)
          return note
        }
        updatedIds.push(note.id)
        return updated
      }),
    }
  }

  if (action.type === 'dismiss') {
    updateNotes((note) => markCaptureDismissed(note, now))
  }

  if (action.type === 'add_tag') {
    const tag = next.tags.find((item) => item.id === action.tagId && item.workspaceId === workspaceId && !item.archivedAt)
    updateNotes((note) => tag ? { ...note, tagIds: [...new Set([...(note.tagIds ?? []), tag.id])], updatedAt: now } : null)
  }

  if (action.type === 'assign_object') {
    updateNotes((note) => {
      const linkedObjectIds = sanitizeCaptureLinkedObjectIds([...note.linkedObjectIds, action.objectId], next, workspaceId)
      return linkedObjectIds.includes(action.objectId)
        ? { ...note, linkedObjectIds, updatedAt: now }
        : null
    })
  }

  if (action.type === 'mark_review_reminder') {
    updateNotes((note) => ({
      ...note,
      captureType: 'review_reminder',
      suggestedTargetType: 'review',
      updatedAt: now,
    }))
  }

  if (action.type === 'process_as_notes') {
    const captureNotes = next.captureNotes.map((note) => {
      if (!selected.has(note.id)) return note
      if (note.workspaceId !== workspaceId || note.archivedAt) {
        skippedIds.push(note.id)
        return note
      }
      const target = firstNoteTarget(next, note, workspaceId)
      if (!target) {
        skippedIds.push(note.id)
        return note
      }
      updatedIds.push(note.id)
      return markCaptureProcessed(note, now)
    })
    next = {
      ...next,
      assets: next.assets.map((asset) => {
        const notesForAsset = next.captureNotes.filter((note) => selected.has(note.id) && note.workspaceId === workspaceId && note.linkedObjectIds.includes(asset.id) && firstNoteTarget(next, note, workspaceId)?.type === 'asset')
        return notesForAsset.reduce((current, note) => appendCaptureToAssetNote(current, note), asset)
      }),
      services: next.services.map((service) => {
        const notesForService = next.captureNotes.filter((note) => selected.has(note.id) && note.workspaceId === workspaceId && note.linkedObjectIds.includes(service.id) && firstNoteTarget(next, note, workspaceId)?.type === 'service')
        return notesForService.reduce((current, note) => appendCaptureToServiceNote(current, note), service)
      }),
      locations: next.locations.map((location) => {
        const notesForLocation = next.captureNotes.filter((note) => selected.has(note.id) && note.workspaceId === workspaceId && note.linkedObjectIds.includes(location.id) && firstNoteTarget(next, note, workspaceId)?.type === 'location')
        return notesForLocation.reduce((current, note) => ({
          ...current,
          notes: appendCapturedText(current.notes, note.rawText),
          updatedAt: now,
        }), location)
      }),
      captureNotes,
    }
  }

  ids.forEach((id) => {
    if (!updatedIds.includes(id) && !skippedIds.includes(id)) skippedIds.push(id)
  })

  return {
    data: next,
    updatedIds: [...new Set(updatedIds)],
    skippedIds: [...new Set(skippedIds)],
  }
}

export function applyConvertedCapture(
  state: LocalFirstData,
  conversion: CaptureConversionState | null,
  next: LocalFirstData,
  target: CaptureConversionState['target'],
  convertedLabel: string,
) {
  if (!conversion || conversion.target !== target) return { next, events: [] as AuditEventInput[] }
  const note = state.captureNotes.find((item) => item.id === conversion.captureId)
  if (!note) return { next, events: [] as AuditEventInput[] }
  const processed = markCaptureProcessed(note)
  const convertedObject = target === 'knownIssue'
    ? next.knownIssues.find((item) => item.workspaceId === note.workspaceId && item.title === captureTitle(note) && !state.knownIssues.some((existing) => existing.id === item.id))
    : next.procedures.find((item) => item.workspaceId === note.workspaceId && item.title === captureTitle(note) && !state.procedures.some((existing) => existing.id === item.id))
  const relinkedAttachments = convertedObject
    ? next.attachments.map((attachment) => attachment.linkedObjectType === 'captureNote' && attachment.linkedObjectId === note.id
      ? {
          ...attachment,
          linkedObjectType: target === 'knownIssue' ? 'knownIssue' as const : 'procedure' as const,
          linkedObjectId: convertedObject.id,
          updatedAt: new Date().toISOString(),
        }
      : attachment)
    : next.attachments
  return {
    next: {
      ...next,
      captureNotes: next.captureNotes.map((item) => item.id === note.id ? processed : item),
      attachments: relinkedAttachments,
    },
    events: [{
      workspaceId: note.workspaceId,
      entityType: 'CaptureNote',
      entityId: note.id,
      action: 'capture_processed' as const,
      summary: `Capture note ${captureTitle(note)} processed into ${convertedLabel}`,
    }],
  }
}

function firstNoteTarget(data: LocalFirstData, note: CaptureNote, workspaceId: string): { type: 'asset' | 'service' | 'location'; id: string } | null {
  const asset = data.assets.find((item) => item.workspaceId === workspaceId && !item.archivedAt && note.linkedObjectIds.includes(item.id))
  if (asset) return { type: 'asset', id: asset.id }
  const service = data.services.find((item) => item.workspaceId === workspaceId && !item.archivedAt && note.linkedObjectIds.includes(item.id))
  if (service) return { type: 'service', id: service.id }
  const location = data.locations.find((item) => item.workspaceId === workspaceId && !item.archivedAt && note.linkedObjectIds.includes(item.id))
  if (location) return { type: 'location', id: location.id }
  return null
}
