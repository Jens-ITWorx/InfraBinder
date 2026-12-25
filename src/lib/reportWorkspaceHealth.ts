import type { LocalFirstData } from '../types/dataContracts'
import { buildDataSafetyStatus, type BrowserStorageEstimate } from './dataSafety'
import { scanDataIntegrity } from './dataIntegrity'
import { buildReviewIssues } from './lifecycle'
import type { ObjectFocus } from './objectFocus'
import type { AppSettings } from './settings'
import { buildRenewalItems } from './vendors'
import { buildMissingInformation } from './workspaceMissingInformation'
import { clamp, severityRank, workspaceOrFallback } from './reportShared'
import type { ReportSeverity, WorkspaceHealthReport, WorkspaceHealthSection } from './reportTypes'

/** The per-workspace finding lists behind the health sections; shared so callers do not rebuild them. */
export type WorkspaceHealthInputs = {
  missing: ReturnType<typeof buildMissingInformation>
  reviewIssues: ReturnType<typeof buildReviewIssues>
  renewals: ReturnType<typeof buildRenewalItems>
  networkGaps: ReturnType<typeof buildMissingInformation>
  reviewableCount: number
}

export function collectWorkspaceHealthInputs(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): WorkspaceHealthInputs {
  const gaps = buildMissingInformation(data, workspaceId)
  const reviewable = reviewableEntitiesForHealth(data, workspaceId).filter((record) => !record.archivedAt)
  return {
    // The queue contains both kinds, but each gap contributes to exactly one health lane.
    missing: gaps.filter((gap) => gap.objectType !== 'Network'),
    networkGaps: gaps.filter((gap) => gap.objectType === 'Network'),
    reviewIssues: buildReviewIssues(reviewable, now),
    reviewableCount: reviewable.length,
    renewals: buildRenewalItems(data, workspaceId, now),
  }
}

const reviewTypes = {
  sites: 'Site', locations: 'Location', users: 'User', assets: 'Asset', services: 'Service',
  procedures: 'Procedure', knownIssues: 'Known Issue', vendors: 'Vendor', licenses: 'License',
  contracts: 'Contract', networkObjects: 'Network', racks: 'Rack',
} as const

const reviewCollections = Object.keys(reviewTypes) as Array<keyof typeof reviewTypes>
const focusIndexes = new WeakMap<LocalFirstData, Map<string, ObjectFocus['objectType']>>()

export function reviewFocus(data: LocalFirstData, objectId: string): ObjectFocus | undefined {
  let index = focusIndexes.get(data)
  if (!index) {
    index = new Map()
    for (const key of reviewCollections) {
      for (const item of data[key]) if (!item.archivedAt) index.set(item.id, reviewTypes[key])
    }
    focusIndexes.set(data, index)
  }
  const objectType = index.get(objectId)
  return objectType ? { objectType, objectId } : undefined
}

export function buildWorkspaceHealthReport(
  data: LocalFirstData,
  workspaceId: string,
  settings: Partial<AppSettings> = {},
  now = new Date().toISOString(),
  storageEstimate?: BrowserStorageEstimate | null,
  inputs: WorkspaceHealthInputs = collectWorkspaceHealthInputs(data, workspaceId, now),
): WorkspaceHealthReport {
  const workspace = workspaceOrFallback(data, workspaceId)
  const dataSafety = buildDataSafetyStatus(data, settings as AppSettings, now, storageEstimate)
  const integrity = scanDataIntegrity(data, now)
  const { missing, reviewIssues, renewals, networkGaps } = inputs
  const actionableRenewals = renewals.filter((item) => item.state === 'expired' || item.state === 'within_30').length
  const captures = data.captureNotes.filter((item) => item.workspaceId === workspaceId && !item.archivedAt && item.status !== 'processed' && item.status !== 'dismissed')
  const attachments = data.attachments.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
  const active = (item: { workspaceId: string; archivedAt?: string }) => item.workspaceId === workspaceId && !item.archivedAt
  const documented = [data.sites, data.locations, data.assets, data.services, data.procedures,
    data.vendors, data.licenses, data.contracts, data.racks].reduce((sum, records) => sum + records.filter(active).length, 0)
  const networkCount = data.networkObjects.filter(active).length + data.ipAddressRecords.filter(active).length
  const affected = (items: typeof missing) => new Set(items.map((item) => item.objectId)).size
  const integrityCount = integrity.counts.critical + integrity.counts.warning
  const integrityRecords = new Set(integrity.items.filter((item) => item.severity !== 'info').map((item) => [item.collection, item.entityId].join('/')))
  // Integrity covers the repository, excluding the IP registry checked by the network lane.
  const allRecords = Object.entries(data).reduce((sum, [key, value]) =>
    sum + (key !== 'ipAddressRecords' && Array.isArray(value) ? value.length : 0), 0)

  const sections: WorkspaceHealthSection[] = [
    section('documentation', 'Documentation completeness', missing.length, missing.some((item) => item.severity === 'critical') ? 'critical' : 'warning',
      `${missing.length} documentation ${missing.length === 1 ? 'gap' : 'gaps'} excluding network`, 'Open the Review Queue and complete missing fields.', documented, affected(missing)),
    section('review', 'Review health', reviewIssues.length, reviewIssues.some((item) => item.category === 'overdue') ? 'critical' : 'warning',
      `${reviewIssues.length} ${reviewIssues.length === 1 ? 'record' : 'records'} to review`, 'Open the Review Queue and review overdue or stale records.', inputs.reviewableCount),
    backupSection(dataSafety.backup.status, dataSafety.backup.message),
    section('renewals', 'Renewals', actionableRenewals, 'warning', `${actionableRenewals} expired or due within 30 days`, 'Open Vendors & Renewals and confirm ownership/dates.', renewals.length),
    section('network', 'Network documentation', networkGaps.length, 'warning', `${networkGaps.length} network documentation ${networkGaps.length === 1 ? 'gap' : 'gaps'}`,
      'Open Network and document VLANs, ports, IPs and physical paths.', networkCount, affected(networkGaps)),
    section('capture', 'Capture backlog', captures.length, 'warning', `${captures.length} open capture ${captures.length === 1 ? 'note' : 'notes'}`, 'Triage Capture Inbox and convert useful notes into structured records.', data.captureNotes.filter(active).length),
    section('integrity', 'Data integrity', integrityCount, integrity.counts.critical ? 'critical' : 'warning', `${integrityCount} integrity ${integrityCount === 1 ? 'finding' : 'findings'} across all workspaces`,
      'Open Settings and download the Data Integrity Report.', allRecords, integrityRecords.size),
    {
      id: 'attachments', label: 'Attachment health', count: attachments.length ? 0 : 1,
      severity: attachments.length ? 'ok' : 'info', score: attachments.length ? 100 : 92,
      summary: `${attachments.length} active evidence ${attachments.length === 1 ? 'file' : 'files'}`,
      recommendedAction: attachments.length ? 'No immediate action.' : 'Attach evidence to important assets, contracts, procedures and network objects.',
    },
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
  population: number,
  affectedRecords = issueCount,
): WorkspaceHealthSection {
  const severity = issueCount ? issueSeverity : 'ok'
  return {
    id,
    label,
    severity,
    count: issueCount,
    // Coverage counts an incomplete record once, even when it has multiple missing fields.
    score: issueCount ? clamp(Math.round(100 * (1 - affectedRecords / Math.max(1, population)))) : 100,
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
    count: severity === 'ok' ? 0 : 1,
    score: severity === 'critical' ? 35 : severity === 'warning' ? 70 : severity === 'info' ? 80 : 100,
    summary: message,
    recommendedAction: severity === 'ok' ? 'No immediate action.' : 'Open Settings and download a fresh encrypted or JSON backup.',
  }
}

/**
 * Records whose review lifecycle feeds the health report, the overview lenses and the Review Queue.
 * The workspace itself is left out: it cannot be marked as reviewed, so counting it kept every score below 100.
 */
export function reviewableEntitiesForHealth(data: LocalFirstData, workspaceId: string) {
  return [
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
