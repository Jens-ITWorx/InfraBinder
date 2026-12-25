import type { Asset, AttachmentLinkedObjectType, CaptureNote, CaptureStatus, Service } from '../types'
import type { CaptureConversionState } from '../types/captureContracts'
import type { LocalFirstData } from '../types/dataContracts'
import type { AuditEventInput } from './lifecycle'
import { normalizeCaptureStatus } from './captureStatus'
import { appendCapturedText, captureTitle } from './captureText'
import type { CaptureBulkAction, CaptureBulkActionResult, CaptureNoteOutput } from './captureTypes'
import { sanitizeCaptureLinkedObjectIds } from './captureValidation'

export function appendCaptureToAssetNote(asset: Asset, note: CaptureNote): Asset {
  return { ...asset, notes: appendCapturedText(asset.notes, note.rawText), updatedAt: new Date().toISOString() }
}

export function appendCaptureToServiceNote(service: Service, note: CaptureNote): Service {
  return { ...service, notes: appendCapturedText(service.notes, note.rawText), updatedAt: new Date().toISOString() }
}

export const captureNoteTargets = {
  asset_note: { collection: 'assets', linkedObjectType: 'asset', entityType: 'Asset', label: 'asset' },
  service_note: { collection: 'services', linkedObjectType: 'service', entityType: 'Service', label: 'service' },
  location_note: { collection: 'locations', linkedObjectType: 'location', entityType: 'Location', label: 'location' },
  vendor_note: { collection: 'vendors', linkedObjectType: 'vendor', entityType: 'Vendor', label: 'vendor' },
  network_note: { collection: 'networkObjects', linkedObjectType: 'networkObject', entityType: 'NetworkObject', label: 'network' },
} as const satisfies Record<CaptureNoteOutput, { collection: keyof LocalFirstData; linkedObjectType: AttachmentLinkedObjectType; entityType: string; label: string }>

/** A processed capture leaves the inbox, so files left on it would be out of reach. */
export function moveCaptureEvidence(data: LocalFirstData, noteId: string, linkedObjectType: AttachmentLinkedObjectType, linkedObjectId: string, now: string) {
  return data.attachments.map((attachment) => attachment.linkedObjectType === 'captureNote' && attachment.linkedObjectId === noteId
    ? { ...attachment, linkedObjectType, linkedObjectId, updatedAt: now }
    : attachment)
}

/** Adds the text and the evidence to the first linked object of that kind; undefined when there is none. */
export function addCaptureToNotes(data: LocalFirstData, note: CaptureNote, output: CaptureNoteOutput, now: string) {
  const { collection, linkedObjectType } = captureNoteTargets[output]
  const items = data[collection] as { id: string; workspaceId: string; name: string; notes?: string; archivedAt?: string }[]
  const target = items.find((item) => item.workspaceId === note.workspaceId && !item.archivedAt && note.linkedObjectIds.includes(item.id))
  if (!target) return undefined
  return {
    target,
    data: {
      ...data,
      [collection]: items.map((item) => item.id === target.id ? { ...item, notes: appendCapturedText(item.notes ?? '', note.rawText), updatedAt: now } : item),
      captureNotes: data.captureNotes.map((item) => item.id === note.id ? markCaptureProcessed(item, now) : item),
      attachments: moveCaptureEvidence(data, note.id, linkedObjectType, target.id, now),
    } as LocalFirstData,
  }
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
    data.captureNotes.filter((note) => selected.has(note.id)).forEach((note) => {
      const added = note.workspaceId === workspaceId && !note.archivedAt
        && (addCaptureToNotes(next, note, 'asset_note', now) ?? addCaptureToNotes(next, note, 'service_note', now) ?? addCaptureToNotes(next, note, 'location_note', now))
      if (added) next = added.data
      ;(added ? updatedIds : skippedIds).push(note.id)
    })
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
  const collection = target === 'knownIssue' ? 'knownIssues' : 'procedures'
  // The title may have been edited in the form, so the new object is the one that was not there before.
  const created = next[collection].find((item) => item.workspaceId === note.workspaceId && !state[collection].some((existing) => existing.id === item.id))
  return {
    next: {
      ...next,
      captureNotes: next.captureNotes.map((item) => item.id === note.id ? processed : item),
      attachments: created ? moveCaptureEvidence(next, note.id, target, created.id, new Date().toISOString()) : next.attachments,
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
