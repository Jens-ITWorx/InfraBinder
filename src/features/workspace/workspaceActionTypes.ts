import type { Workspace } from '../../types'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { AppSettings } from '../../lib/settings'
import type { LocalFirstData } from '../../types/dataContracts'

export type ConfirmConfig = {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  destructive: boolean
  cancelStatus: string
  onConfirm: () => void
}

export type WorkspaceActionOptions = {
  state: LocalFirstData
  activeWorkspace: Workspace
  patchSettings: (patch: Partial<AppSettings>) => void
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  requestConfirm: (config: ConfirmConfig) => void
  setTransientStatus: (status: string, timeout?: number) => void
}
