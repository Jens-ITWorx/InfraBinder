import type { Attachment, AttachmentCategory, AttachmentLinkedObjectType, CommandSnippet, Procedure, ProcedureRun, ProcedureRunStep } from './index'
import type { ReviewableEntity } from '../lib/lifecycle'

export type LifecycleHandlers<T extends ReviewableEntity> = {
  onMarkReviewed: (item: T) => void
  onMarkNeedsReview: (item: T) => void
  onSetReviewInterval: (item: T) => void
  onClearReviewDate: (item: T) => void
}

export type AttachmentInput = {
  linkedObjectType: AttachmentLinkedObjectType
  linkedObjectId: string
  file: File
  description: string
  category: AttachmentCategory
}

export type AttachmentHandlers = {
  onCreateAttachment: (input: AttachmentInput) => void
  onUpdateAttachment: (attachment: Attachment, patch: Pick<Attachment, 'description' | 'category'>) => void
  onArchiveAttachment: (attachment: Attachment) => void
  onOpenAttachment: (attachment: Attachment) => void
}

export type ProcedureRunHandlers = {
  onStartRun: (procedure: Procedure) => ProcedureRun
  onUpdateStep: (run: ProcedureRun, stepId: string, patch: Partial<Pick<ProcedureRunStep, 'status' | 'notes'>>) => void
  onCompleteRun: (run: ProcedureRun, verificationNotes: string) => void
  onCancelRun: (run: ProcedureRun, runNotes: string) => void
  onExportRun: (run: ProcedureRun) => void
}

export type CommandSnippetHandlers = {
  onSaveCommandSnippet: (draft: Partial<CommandSnippet>, workspaceId: string) => { ok: boolean }
  onArchiveCommandSnippet: (snippet: CommandSnippet) => void
  onCopyCommand: (snippet: CommandSnippet) => void
  onExportCommandSnippet: (snippet: CommandSnippet) => void
}
