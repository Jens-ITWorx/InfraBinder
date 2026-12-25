import { applyConvertedCapture } from '../../lib/capture'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { CaptureConversionState } from '../../types/captureContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import type { EditorState } from '../../types/editorContracts'
import { buildEditorSaveMutation } from './editorMutations'

export type EditorSaveActionOptions = {
  state: LocalFirstData
  editor: EditorState | null
  captureConversion: CaptureConversionState | null
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  persistWithAudits: (next: LocalFirstData, events: AuditEventInput[], status?: string) => void
  setActiveWorkspaceId: (workspaceId: string) => void
  setCaptureConversion: (conversion: CaptureConversionState | null) => void
  setEditor: (editor: EditorState | null) => void
  setTransientStatus: (message: string, duration?: number) => void
}

type SaveHelperOptions = Pick<EditorSaveActionOptions, 'persistWithAudit' | 'setEditor'>
type CaptureSaveHelperOptions = Pick<EditorSaveActionOptions, 'state' | 'captureConversion' | 'persistWithAudits' | 'setCaptureConversion' | 'setEditor'>

export function persistEditorSave<T extends { id: string }>(
  { persistWithAudit, setEditor }: SaveHelperOptions,
  options: Parameters<typeof buildEditorSaveMutation<T>>[0],
) {
  const mutation = buildEditorSaveMutation(options)
  persistWithAudit(mutation.next, mutation.event, mutation.status)
  setEditor(null)
  return mutation
}

export function persistConvertedCaptureSave<T extends { id: string }>(
  { state, captureConversion, persistWithAudits, setCaptureConversion, setEditor }: CaptureSaveHelperOptions,
  options: Parameters<typeof buildEditorSaveMutation<T>>[0],
  target: CaptureConversionState['target'],
  convertedLabel: string,
) {
  const mutation = buildEditorSaveMutation(options)
  const conversion = applyConvertedCapture(state, captureConversion, mutation.next, target, convertedLabel)
  persistWithAudits(conversion.next, [mutation.event, ...conversion.events], mutation.status)
  if (captureConversion?.target === target) setCaptureConversion(null)
  setEditor(null)
  return mutation
}
