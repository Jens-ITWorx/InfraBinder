import type { LocalFirstData } from '../types/dataContracts'
import { buildCaptureDocumentDraft, buildCaptureDocumentVersion } from './captureDrafts'
import { addCaptureToNotes, captureNoteTargets, markCaptureProcessed, moveCaptureEvidence } from './captureMutations'
import { captureTitle } from './captureText'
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

  if (output.type !== 'document_draft') {
    const { entityType, label } = captureNoteTargets[output.type]
    const object = output.type === 'network_note' ? 'network object' : label
    const added = addCaptureToNotes(data, note, output.type, now)
    if (!added) return { data, skipped: true, reason: `Link ${output.type === 'asset_note' ? 'an' : 'a'} ${object} first`, events: [] }
    return {
      data: added.data,
      outputId: added.target.id,
      skipped: false,
      events: [
        { workspaceId, entityType, entityId: added.target.id, action: 'update', summary: `Capture note added to ${object} ${added.target.name}` },
        { workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as ${label} note` },
      ],
    }
  }

  const document = buildCaptureDocumentDraft(data, note, now)
  const version = buildCaptureDocumentVersion(document, now)
  const processed = markCaptureProcessed(note, now)
  return {
    data: {
      ...data,
      documents: [document, ...data.documents],
      documentVersions: [version, ...data.documentVersions],
      captureNotes: data.captureNotes.map((item) => item.id === note.id ? processed : item),
      attachments: moveCaptureEvidence(data, note.id, 'document', document.id, now),
    },
    outputId: document.id,
    skipped: false,
    events: [
      { workspaceId, entityType: 'Document', entityId: document.id, action: 'create', summary: `Document draft ${document.title} created from capture` },
      { workspaceId, entityType: 'CaptureNote', entityId: note.id, action: 'capture_processed', summary: `Capture note ${captureTitle(note)} processed as document draft` },
    ],
  }
}
