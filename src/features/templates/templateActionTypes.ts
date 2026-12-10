import type { Workspace } from '../../types'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { LocalFirstData } from '../../types/dataContracts'
import type { ViewId } from '../../types/appContracts'

export type ConfirmConfig = {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  destructive: boolean
  cancelStatus: string
  onConfirm: () => void
}

export type TemplateActionOptions = {
  state: LocalFirstData
  activeWorkspace: Workspace
  persistState: (next: LocalFirstData, status?: string) => void
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  requestConfirm: (config: ConfirmConfig) => void
  setTransientStatus: (status: string, timeout?: number) => void
  setActiveWorkspaceId: (workspaceId: string) => void
  setView: (view: ViewId) => void
}
