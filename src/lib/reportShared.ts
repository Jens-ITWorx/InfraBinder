import type { Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { ReportSeverity } from './reportTypes'

export function workspaceOrFallback(data: LocalFirstData, workspaceId: string): Workspace {
  return data.workspaces.find((workspace) => workspace.id === workspaceId) ?? {
    id: workspaceId,
    name: workspaceId,
    type: 'internal',
    description: '',
    supportLevel: '',
    qualityScore: 0,
    attentionSummary: '',
    createdAt: '',
    updatedAt: '',
  }
}

export function severityRank(severity: ReportSeverity) {
  return { ok: 0, info: 1, warning: 2, critical: 3 }[severity]
}

export function clamp(value: number) {
  return Math.max(0, Math.min(100, value))
}
