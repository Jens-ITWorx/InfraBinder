import type { LocalFirstData } from '../types/dataContracts'
import { buildDataSafetyStatus, type BrowserStorageEstimate } from './dataSafety'
import { scanDataIntegrity } from './dataIntegrity'
import { buildReviewIssues } from './lifecycle'
import { buildNetworkMissingInformation } from './networkReports'
import { buildDashboardCockpit } from './product'
import type { AppSettings } from './settings'
import { buildRenewalItems } from './vendors'
import { buildMissingInformation } from './workspaceMissingInformation'
import { clamp, severityRank, workspaceOrFallback } from './reportShared'
import type { ReportSeverity, WorkspaceHealthReport, WorkspaceHealthSection } from './reportTypes'

export function buildWorkspaceHealthReport(
  data: LocalFirstData,
  workspaceId: string,
  settings: Partial<AppSettings> = {},
  now = new Date().toISOString(),
  storageEstimate?: BrowserStorageEstimate | null,
): WorkspaceHealthReport {
  const workspace = workspaceOrFallback(data, workspaceId)
  const cockpit = buildDashboardCockpit(data, workspaceId, now)
  const dataSafety = buildDataSafetyStatus(data, settings as AppSettings, now, storageEstimate)
  const integrity = scanDataIntegrity(data, now)
  const missing = buildMissingInformation(data, workspaceId)
  const reviewIssues = buildReviewIssues(reviewableEntities(data, workspaceId), now)
  const renewals = buildRenewalItems(data, workspaceId, now)
  const networkGaps = buildNetworkMissingInformation(data, workspaceId)
  const captures = data.captureNotes.filter((item) => item.workspaceId === workspaceId && !item.archivedAt && item.status !== 'processed' && item.status !== 'dismissed')
  const attachments = data.attachments.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)

  const sections: WorkspaceHealthSection[] = [
    section('documentation', 'Documentation completeness', missing.length, 'critical', `${missing.length} missing-information items`, 'Open Missing Info and complete critical records.'),
    section('review', 'Review health', reviewIssues.length, 'critical', `${reviewIssues.length} review lifecycle items`, 'Review overdue or stale objects from the Documentation Lifecycle queue.'),
    backupSection(dataSafety.backup.status, dataSafety.backup.message),
    section('renewals', 'Renewals', renewals.filter((item) => item.state === 'expired' || item.state === 'within_30').length, 'warning', `${cockpit.expiringRenewals} renewal items need attention`, 'Open Vendors & Renewals and confirm ownership/dates.'),
    section('network', 'Network documentation', networkGaps.length, 'warning', `${networkGaps.length} network documentation gaps`, 'Open Network and document VLANs, ports, IPs and physical paths.'),
    section('capture', 'Capture backlog', captures.length, 'warning', `${captures.length} open capture notes`, 'Triage Capture Inbox and convert useful notes into structured records.'),
    section('integrity', 'Data integrity', integrity.counts.critical + integrity.counts.warning, integrity.counts.critical ? 'critical' : 'warning', `${integrity.items.length} integrity scan findings`, 'Open Settings and download the Data Integrity Report.'),
    section('attachments', 'Attachment health', attachments.length ? 0 : 1, 'info', `${attachments.length} active evidence files`, 'Attach evidence to important assets, contracts, procedures and network objects.'),
  ]
  const score = clamp(Math.round(sections.reduce((sum, item) => sum + item.score, 0) / sections.length))
  return {
    workspaceId,
    workspaceName: workspace.name,
    generatedAt: now,
    score,
    sections,
    topActions: sections
      .filter((item) => item.severity !== 'ok')
      .sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || a.score - b.score)
      .slice(0, 5)
      .map((item) => item.recommendedAction),
  }
}

function section(
  id: WorkspaceHealthSection['id'],
  label: string,
  issueCount: number,
  issueSeverity: ReportSeverity,
  summary: string,
  recommendedAction: string,
): WorkspaceHealthSection {
  const severity = issueCount ? issueSeverity : 'ok'
  return {
    id,
    label,
    severity,
    score: issueCount ? clamp(100 - issueCount * (issueSeverity === 'critical' ? 12 : 8)) : 100,
    summary,
    recommendedAction: issueCount ? recommendedAction : 'No immediate action.',
  }
}

function backupSection(status: string, message: string): WorkspaceHealthSection {
  const severity: ReportSeverity = status === 'critical' ? 'critical' : status === 'warning' ? 'warning' : status === 'unknown' ? 'info' : 'ok'
  return {
    id: 'backup',
    label: 'Backup health',
    severity,
    score: severity === 'critical' ? 35 : severity === 'warning' ? 70 : severity === 'info' ? 80 : 100,
    summary: message,
    recommendedAction: severity === 'ok' ? 'No immediate action.' : 'Open Settings and download a fresh encrypted or JSON backup.',
  }
}

function reviewableEntities(data: LocalFirstData, workspaceId: string) {
  return [
    ...data.workspaces.filter((item) => item.id === workspaceId),
    ...data.sites.filter((item) => item.workspaceId === workspaceId),
    ...data.locations.filter((item) => item.workspaceId === workspaceId),
    ...data.users.filter((item) => item.workspaceId === workspaceId),
    ...data.assets.filter((item) => item.workspaceId === workspaceId),
    ...data.services.filter((item) => item.workspaceId === workspaceId),
    ...data.procedures.filter((item) => item.workspaceId === workspaceId),
    ...data.knownIssues.filter((item) => item.workspaceId === workspaceId),
    ...data.vendors.filter((item) => item.workspaceId === workspaceId),
    ...data.licenses.filter((item) => item.workspaceId === workspaceId),
    ...data.contracts.filter((item) => item.workspaceId === workspaceId),
    ...data.networkObjects.filter((item) => item.workspaceId === workspaceId),
    ...data.racks.filter((item) => item.workspaceId === workspaceId),
  ]
}
