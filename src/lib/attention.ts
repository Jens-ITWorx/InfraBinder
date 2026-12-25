import type { LocalFirstData } from '../types/dataContracts'
import type { ViewId } from '../types/appContracts'
import { buildWorkspaceHealthReport, collectWorkspaceHealthInputs, type WorkspaceHealthInputs } from './reportWorkspaceHealth'
import type { ReportSeverity, WorkspaceHealthSection } from './reportTypes'
import type { AppSettings } from './settings'

export type AttentionLaneId = WorkspaceHealthSection['id']
export type AttentionState = 'calm' | 'watch' | 'attention'

export type AttentionLane = {
  id: AttentionLaneId
  label: string
  count: number
  severity: ReportSeverity
  /** Contribution of this lane to the health score (0–100). */
  score: number
  summary: string
  recommendedAction: string
  target: ViewId
  actionable: boolean
}

export type AttentionModel = {
  workspaceId: string
  generatedAt: string
  lanes: AttentionLane[]
  actionableLanes: AttentionLane[]
  /** Sum of the counts of every actionable lane — the one "needs attention" number. */
  total: number
  /** Average of the lane scores; explained lane by lane in the UI. */
  score: number
  state: AttentionState
  /** True when the workspace holds no documented records yet; a health percentage then means nothing. */
  empty: boolean
  /** The finding lists the lanes were counted from, so lenses list exactly what was counted. */
  inputs: WorkspaceHealthInputs
}

const documentedCollections = ['sites', 'locations', 'users', 'assets', 'services', 'procedures', 'knownIssues', 'networkObjects', 'racks', 'vendors', 'licenses', 'contracts', 'captureNotes', 'ipAddressRecords', 'attachments'] as const

/** Counts the workspace's own documentation records (archived ones excluded). */
export function documentedRecordCount(data: LocalFirstData, workspaceId: string) {
  let count = 0
  for (const key of documentedCollections) {
    const records = (data as unknown as Record<string, unknown>)[key]
    if (!Array.isArray(records)) continue
    count += records.filter((record: { workspaceId?: string; archivedAt?: string }) => record?.workspaceId === workspaceId && !record.archivedAt).length
  }
  return count
}

export const attentionLaneTargets: Record<AttentionLaneId, ViewId> = {
  documentation: 'missing-info',
  review: 'missing-info',
  backup: 'settings',
  renewals: 'vendors-renewals',
  network: 'network',
  capture: 'capture-inbox',
  integrity: 'settings',
  attachments: 'dashboard',
}

const severityOrder: Record<ReportSeverity, number> = { critical: 3, warning: 2, info: 1, ok: 0 }

/**
 * Single source of truth for workspace attention. Every count, badge, lens and
 * the ambient system state derive from these lanes so they always add up.
 */
export function buildAttentionModel(
  data: LocalFirstData,
  workspaceId: string,
  settings: Partial<AppSettings> = {},
  now = new Date().toISOString(),
): AttentionModel {
  const inputs = collectWorkspaceHealthInputs(data, workspaceId, now)
  const report = buildWorkspaceHealthReport(data, workspaceId, settings, now, undefined, inputs)
  const lanes: AttentionLane[] = report.sections.map((section) => ({
    id: section.id,
    label: section.label,
    count: section.count,
    severity: section.severity,
    score: section.score,
    summary: section.summary,
    recommendedAction: section.recommendedAction,
    target: attentionLaneTargets[section.id],
    actionable: section.count > 0 && (section.severity === 'critical' || section.severity === 'warning'),
  }))
  const actionableLanes = lanes
    .filter((lane) => lane.actionable)
    .sort((a, b) => severityOrder[b.severity] - severityOrder[a.severity] || b.count - a.count)
  const total = actionableLanes.reduce((sum, lane) => sum + lane.count, 0)
  const state: AttentionState = actionableLanes.some((lane) => lane.severity === 'critical')
    ? 'attention'
    : actionableLanes.length
      ? 'watch'
      : 'calm'

  return { workspaceId, generatedAt: now, lanes, actionableLanes, total, score: report.score, state, empty: documentedRecordCount(data, workspaceId) === 0, inputs }
}

/** Open findings per view, summed from the attention lanes so the rail adds up to the status strip. */
export function attentionCountsByView(attention: AttentionModel | null): Partial<Record<ViewId, number>> {
  const counts: Partial<Record<ViewId, number>> = {}
  for (const lane of attention?.actionableLanes ?? []) counts[lane.target] = (counts[lane.target] ?? 0) + lane.count
  return counts
}
