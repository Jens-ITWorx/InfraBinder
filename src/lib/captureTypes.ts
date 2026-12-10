import type { CaptureNote, CaptureStatus } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { AuditEventInput } from './lifecycle'

export interface CaptureValidationResult {
  value: Partial<CaptureNote>
  errors: Record<string, string>
  warnings: Record<string, string>
}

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

export type CaptureOutputConversion =
  | { type: 'vendor_note' }
  | { type: 'network_note' }
  | { type: 'document_draft' }

export interface CaptureOutputConversionResult {
  data: LocalFirstData
  outputId?: string
  skipped: boolean
  reason?: string
  events: AuditEventInput[]
}
