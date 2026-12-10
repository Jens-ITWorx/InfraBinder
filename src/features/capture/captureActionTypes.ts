import type { CaptureNote, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { CaptureConversionState, QuickCaptureInput } from '../../types/captureContracts'
import type { EditorState } from '../../types/editorContracts'

export type CaptureActionOptions = {
  state: LocalFirstData
  activeWorkspace: Workspace
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  persistWithAudits: (next: LocalFirstData, events: AuditEventInput[], status?: string) => void
  setEditor: (editor: EditorState | null) => void
  setCaptureConversion: (conversion: CaptureConversionState | null) => void
  setTransientStatus: (status: string, timeout?: number) => void
}

export type AddCaptureNoteAction = (input: QuickCaptureInput) => void

export type CaptureUpdateHandler = (
  note: CaptureNote,
  nextNote: CaptureNote,
  action: AuditEventInput['action'],
  summary: string,
  status?: string,
) => void
