import type { LocalFirstData } from '../../types/dataContracts'
import { buildMissingInformation } from '../../lib/workspaceMissingInformation'
import { isActiveCaptureStatus } from '../../lib/capture'
import { buildReviewIssues, filterAuditEventsForWorkspace } from '../../lib/lifecycle'
import { buildRenewalCalendarSummary, buildRenewalItems } from '../../lib/vendors'
import { buildNetworkMissingInformation } from '../../lib/networkReports'
import { buildDashboardCockpit } from '../../lib/product'
import { savedViewsForWorkspace, tagsForWorkspace } from '../../lib/tags'
import { buildDataSafetyStatus } from '../../lib/dataSafety'
import { summarizeProcedureReviewPolicies } from '../../lib/procedurePolicies'
import { buildWorkspaceHealthReport } from '../../lib/reports'
import type { AppSettings } from '../../lib/settings'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { Workspace } from '../../types'
import { reviewableEntitiesForWorkspace } from '../shared/reviewHelpers'
import { average, countTaggedItems } from './dashboardCalculations'

export function buildWorkspaceDashboardModel({
  workspace,
  data,
  scoped,
  settings,
}: {
  workspace: Workspace
  data: LocalFirstData
  scoped: ScopedWorkspaceData
  settings: AppSettings
}) {
  const missing = buildMissingInformation(data, workspace.id)
  const cockpit = buildDashboardCockpit(data, workspace.id)
  const dataSafety = buildDataSafetyStatus(data, settings)
  const workspaceHealth = buildWorkspaceHealthReport(data, workspace.id, settings)
  const networkGaps = buildNetworkMissingInformation(data, workspace.id)
  const renewals = buildRenewalItems(data, workspace.id).filter((item) => item.state === 'expired' || item.state === 'within_30' || item.state === 'within_90')
  const renewalSummary = buildRenewalCalendarSummary(data, workspace.id)
  const reviewableEntities = reviewableEntitiesForWorkspace(data, workspace.id)
  const reviewIssues = buildReviewIssues(reviewableEntities)
  const procedurePolicySummary = summarizeProcedureReviewPolicies(data, workspace.id)
  const procedureReviewQueue = procedurePolicySummary.queue.filter((item) => item.category !== 'current')
  const overdue = reviewIssues.filter((item) => item.category === 'overdue')
  const neverReviewed = reviewIssues.filter((item) => item.category === 'never_reviewed')
  const recentlyChanged = reviewIssues.filter((item) => item.category === 'recently_changed')
  const recentlyReviewed = reviewableEntities
    .filter((item) => item.lastReviewedAt && !item.archivedAt)
    .sort((a, b) => Date.parse(b.lastReviewedAt ?? '') - Date.parse(a.lastReviewedAt ?? ''))
    .slice(0, 3)
  const recentActivity = filterAuditEventsForWorkspace(data.auditEvents ?? [], workspace.id).slice(0, 6)
  const openCaptures = scoped.captureNotes.filter((note) => isActiveCaptureStatus(note.status) && !note.archivedAt)
  const savedViews = savedViewsForWorkspace(data, workspace.id).slice(0, 5)
  const tags = tagsForWorkspace(data, workspace.id)
  const taggedAttention = ['critical', 'replace-soon', 'security-sensitive', 'needs-review', 'field-verified'].map((name) => {
    const tag = tags.find((item) => item.name === name)
    return {
      name,
      tag,
      count: tag ? countTaggedItems(data, workspace.id, tag.id) : 0,
    }
  })
  const qualityRows = [
    ['Users', average(scoped.users.map((item) => item.qualityScore))],
    ['Assets', average(scoped.assets.map((item) => item.qualityScore))],
    ['Services', average(scoped.services.map((item) => item.qualityScore))],
    ['Procedures', average(scoped.procedures.map((item) => item.qualityScore))],
    ['Network', average(scoped.assets.filter((asset) => asset.ipAddress !== 'N/A').map((item) => item.qualityScore))],
    ['Known Issues', scoped.knownIssues.length ? 82 : 100],
  ] as const

  return {
    cockpit,
    dataSafety,
    missing,
    networkGaps,
    neverReviewed,
    openCaptures,
    overdue,
    procedurePolicySummary,
    procedureReviewQueue,
    qualityRows,
    recentActivity,
    recentlyChanged,
    recentlyReviewed,
    renewalSummary,
    renewals,
    reviewIssues,
    savedViews,
    taggedAttention,
    workspaceHealth,
  }
}
