import type { CaptureNote } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { captureTriageColumns, isActiveCaptureStatus, normalizeCaptureStatus } from './captureStatus'
import { forbiddenCaptureTextPattern } from './captureText'
import type { CaptureTriageBoard, CaptureValidationResult } from './captureTypes'

export function validateCaptureDraft(draft: Partial<CaptureNote>, data: LocalFirstData, workspaceId: string): CaptureValidationResult {
  const errors: Record<string, string> = {}
  if (!String(draft.rawText ?? '').trim()) errors.rawText = 'Capture note text is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (draft.rawText && forbiddenCaptureTextPattern.test(draft.rawText)) {
    errors.rawText = 'Remove password, secret, token or API key terms before saving.'
  }
  if (draft.title && forbiddenCaptureTextPattern.test(draft.title)) {
    errors.title = 'Remove password, secret, token or API key terms before saving.'
  }

  return {
    value: {
      ...draft,
      workspaceId,
      rawText: String(draft.rawText ?? '').trim(),
      captureType: draft.captureType ?? 'raw_note',
      status: normalizeCaptureStatus(draft.status),
      linkedObjectIds: sanitizeCaptureLinkedObjectIds(draft.linkedObjectIds ?? [], data, workspaceId),
    },
    errors,
    warnings: {},
  }
}

export function filterCaptureNotesForWorkspace(notes: CaptureNote[], workspaceId: string) {
  return notes.filter((note) => note.workspaceId === workspaceId && !note.archivedAt)
}

export function buildCaptureTriageBoard(notes: CaptureNote[], workspaceId: string): CaptureTriageBoard {
  const scoped = filterCaptureNotesForWorkspace(notes, workspaceId)
    .map((note) => ({ ...note, status: normalizeCaptureStatus(note.status) }))
    .sort((a, b) => Date.parse(b.updatedAt ?? b.createdAt ?? '') - Date.parse(a.updatedAt ?? a.createdAt ?? ''))
  return {
    columns: captureTriageColumns.map((column) => ({
      ...column,
      notes: scoped.filter((note) => note.status === column.id),
    })),
    activeCount: scoped.filter((note) => isActiveCaptureStatus(note.status)).length,
    totalCount: scoped.length,
  }
}

export function sanitizeCaptureLinkedObjectIds(ids: string[], data: LocalFirstData, workspaceId: string) {
  const scopedObjects = [
    ...data.assets,
    ...data.users,
    ...data.services,
    ...data.procedures,
    ...data.knownIssues,
    ...data.locations,
    ...data.sites,
    ...data.networkObjects,
    ...data.vendors,
    ...data.licenses,
    ...data.contracts,
  ].filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
  return ids.filter((id, index) => ids.indexOf(id) === index && scopedObjects.some((item) => item.id === id))
}
