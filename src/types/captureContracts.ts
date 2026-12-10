import type { AttachmentCategory, CaptureNote } from './index'

export type CaptureConversionState = {
  captureId: string
  target: 'knownIssue' | 'procedure'
}

export type QuickCaptureInput = {
  title?: string
  rawText: string
  captureType: CaptureNote['captureType']
  linkedObjectIds: string[]
  attachmentFile?: File
  attachmentDescription?: string
  attachmentCategory?: AttachmentCategory
}
