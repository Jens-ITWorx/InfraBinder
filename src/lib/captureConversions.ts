import type { LocalFirstData } from '../types/dataContracts'
import { buildCaptureDocumentDraft, buildCaptureDocumentVersion } from './captureDrafts'
import { markCaptureProcessed } from './captureMutations'
import { appendCapturedText, captureTitle } from './captureText'
import type { CaptureOutputConversion, CaptureOutputConversionResult } from './captureTypes'

export function applyCaptureOutputConversion(
  data: LocalFirstData,
  workspaceId: string,
  captureId: string,
  output: CaptureOutputConversion,
  now = new Date().toISOString(),
): CaptureOutputConversionResult {
  const note = data.captureNotes.find((item) => item.id === captureId)
  if (!note || note.workspaceId !== workspaceId || note.archivedAt) {
    return { data, skipped: true, reason: 'Capture note not found in active workspace', events: [] }
  }

  if (output.type === 'vendor_note') {
    const vendor = data.vendors.find((item) => item.workspaceId === workspaceId && !item.archivedAt && note.linkedObjectIds.includes(item.id))
    if (!vendor) return { data, skipped: true, reason: 'Link a vendor first', events: [] }
    const nextVendor = { ...vendor, notes: appendCapturedText(vendor.notes, note.rawText), updatedAt: now }
    const processed = markCaptureProcessed(note, now)
    return {
      data: {
        ...data,
        vendors: data.vendors.map((item) => item.id === vendor.id ? nextVendor : item),
        captureNotes: data.captureNotes.map((item) => item.id === note.id ? processed : item),
      },
      outputId: vendor.id,
      skipped: false,
      events: [
        { workspaceId, entityType: 'Vendor', entityId: vendor.id, action: 'update', summary: `Capture note added to vendor ${vendor.name}` },
        { workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as vendor note` },
      ],
    }
  }

  if (output.type === 'network_note') {
    const networkObject = data.networkObjects.find((item) => item.workspaceId === workspaceId && !item.archivedAt && note.linkedObjectIds.includes(item.id))
    if (!networkObject) return { data, skipped: true, reason: 'Link a network object first', events: [] }
    const nextNetworkObject = { ...networkObject, notes: appendCapturedText(networkObject.notes, note.rawText), updatedAt: now }
    const processed = markCaptureProcessed(note, now)
    return {
      data: {
        ...data,
        networkObjects: data.networkObjects.map((item) => item.id === networkObject.id ? nextNetworkObject : item),
        captureNotes: data.captureNotes.map((item) => item.id === note.id ? processed : item),
      },
      outputId: networkObject.id,
      skipped: false,
      events: [
        { workspaceId, entityType: 'NetworkObject', entityId: networkObject.id, action: 'update', summary: `Capture note added to network object ${networkObject.name}` },
        { workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as network note` },
      ],
    }
  }

  const document = buildCaptureDocumentDraft(note, now)
  const version = buildCaptureDocumentVersion(document, now)
  const processed = markCaptureProcessed(note, now)
  return {
    data: {
      ...data,
      documents: [document, ...data.documents],
      documentVersions: [version, ...data.documentVersions],
      captureNotes: data.captureNotes.map((item) => item.id === note.id ? processed : item),
      attachments: data.attachments.map((attachment) => attachment.linkedObjectType === 'captureNote' && attachment.linkedObjectId === note.id
        ? {
            ...attachment,
            linkedObjectType: 'document' as const,
            linkedObjectId: document.id,
            updatedAt: now,
          }
        : attachment),
    },
    outputId: document.id,
    skipped: false,
    events: [
      { workspaceId, entityType: 'Document', entityId: document.id, action: 'create', summary: `Document draft ${document.title} created from capture` },
      { workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as document draft` },
    ],
  }
}
