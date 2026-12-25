import type { CaptureNote, CaptureStatus } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { AuditEventInput } from './lifecycle'

export interface CaptureValidationResult {
  value: Partial<CaptureNote>
  errors: Record<string, string>
  warnings: Record<string, string>
}

export type CaptureSaveResult = { saved: true } | { saved: false; reason: string }

export interface CaptureSuggestion {
  captureType: CaptureNote['captureType']
  suggestedTargetType?: CaptureNote['suggestedTargetType']
  linkedObjectIds: string[]
  reason: string
}

export interface CaptureTriageColumn {
  id: CaptureStatus
  title: string
  description: string
  notes: CaptureNote[]
}

export interface CaptureTriageBoard {
  columns: CaptureTriageColumn[]
  activeCount: number
  totalCount: number
}

export type CaptureBulkAction =
  | { type: 'dismiss' }
  | { type: 'add_tag'; tagId: string }
  | { type: 'assign_object'; objectId: string }
  | { type: 'mark_review_reminder' }
  | { type: 'process_as_notes' }

export interface CaptureBulkActionResult {
  data: LocalFirstData
  updatedIds: string[]
  skippedIds: string[]
}

export type CaptureNoteOutput = 'asset_note' | 'service_note' | 'location_note' | 'vendor_note' | 'network_note'

export type CaptureOutputConversion = { type: CaptureNoteOutput | 'document_draft' }

export interface CaptureOutputConversionResult {
  data: LocalFirstData
  outputId?: string
  skipped: boolean
  reason?: string
  events: AuditEventInput[]
}
