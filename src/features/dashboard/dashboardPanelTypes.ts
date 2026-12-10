import type { ViewId, ScopedWorkspaceData } from '../../types/appContracts'
import type { buildMissingInformation } from '../../lib/workspaceMissingInformation'
import type { buildReviewIssues } from '../../lib/lifecycle'
import type { buildDashboardCockpit } from '../../lib/product'
import type { renewalLabel } from '../../lib/vendors'
import type { summarizeProcedureReviewPolicies } from '../../lib/procedurePolicies'

export type SetDashboardView = (view: ViewId) => void
export type DashboardCockpit = ReturnType<typeof buildDashboardCockpit>
export type ProcedurePolicySummary = ReturnType<typeof summarizeProcedureReviewPolicies>
export type ReviewIssue = ReturnType<typeof buildReviewIssues>[number]
export type MissingInformationItem = ReturnType<typeof buildMissingInformation>[number]
export type OpenCaptureNote = ScopedWorkspaceData['captureNotes'][number]
export type RenewalSummary = { actionRequired: number; next30: number; next60: number; next90: number; unscheduled: number }
export type RenewalAttentionItem = { objectType: string; id: string; objectName: string; state: Parameters<typeof renewalLabel>[0] }
export type NetworkGapItem = { id: string; objectName: string; field: string }
