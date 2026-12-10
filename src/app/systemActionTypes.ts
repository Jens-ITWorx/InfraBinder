import type { Dispatch, SetStateAction } from 'react'
import type { EditorState } from '../types/editorContracts'
import type { CaptureConversionState } from '../types/captureContracts'
import type { AppSettings } from '../lib/settings'
import type { SampleRestoreState } from '../components/dialogs/AppDialogs'
import type { ViewId } from '../types/appContracts'
import type { createRepository, LocalFirstData } from '../lib/repository'

export type Repository = ReturnType<typeof createRepository>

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
  repository: Repository
  appSettings: AppSettings
  setState: Dispatch<SetStateAction<LocalFirstData>>
  setSaveStatus: Dispatch<SetStateAction<string>>
  setActiveWorkspaceId: Dispatch<SetStateAction<string>>
  setView: Dispatch<SetStateAction<ViewId>>
  setMobileMenuOpen: Dispatch<SetStateAction<boolean>>
  setQuickCaptureOpen: Dispatch<SetStateAction<boolean>>
  setEditor: Dispatch<SetStateAction<EditorState | null>>
  setCaptureConversion: Dispatch<SetStateAction<CaptureConversionState | null>>
  setSampleRestoreState: Dispatch<SetStateAction<SampleRestoreState>>
  setSampleRestoreError: Dispatch<SetStateAction<string>>
  requestConfirm: (config: SystemConfirmRequest) => void
  patchSettings: (patch: Partial<AppSettings>) => void
  persistSettings: (next: AppSettings) => void
  persistState: (next: LocalFirstData, status?: string) => void
}
