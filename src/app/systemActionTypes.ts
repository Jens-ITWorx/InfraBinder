import type { Dispatch, SetStateAction } from 'react'
import type { EditorState } from '../types/editorContracts'
import type { CaptureConversionState } from '../types/captureContracts'
import type { AppSettings } from '../lib/settings'
import type { SampleRestoreState } from '../components/dialogs/AppDialogs'
import type { ViewId } from '../types/appContracts'
import type { ImportRollbackSnapshot } from '../lib/importSnapshots'
import type { LocalFirstData } from '../lib/repository'
import type { ShowText } from '../lib/transientText'

export type SystemConfirmRequest = {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  destructive: boolean
  cancelStatus: string
  onConfirm: () => void
}

export type SystemActionOptions = {
  state: LocalFirstData
  appSettings: AppSettings
  setTransientStatus: ShowText
  setActiveWorkspaceId: Dispatch<SetStateAction<string>>
  setView: (view: ViewId) => void
  setMobileMenuOpen: Dispatch<SetStateAction<boolean>>
  setQuickCaptureOpen: Dispatch<SetStateAction<boolean>>
  setEditor: Dispatch<SetStateAction<EditorState | null>>
  setCaptureConversion: Dispatch<SetStateAction<CaptureConversionState | null>>
  setSampleRestoreState: Dispatch<SetStateAction<SampleRestoreState>>
  setSampleRestoreError: Dispatch<SetStateAction<string>>
  requestConfirm: (config: SystemConfirmRequest) => void
  persistSettings: (next: AppSettings) => void
  /** `change` receives the list as it is stored now, not the one of this render. */
  persistImportSnapshots: (change: (stored: ImportRollbackSnapshot[]) => ImportRollbackSnapshot[]) => Promise<void>
  persistState: (next: LocalFirstData, status?: string) => Promise<boolean>
}
