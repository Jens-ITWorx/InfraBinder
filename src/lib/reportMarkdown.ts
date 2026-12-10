import type { LocalFirstData } from '../types/dataContracts'
import { type BrowserStorageEstimate } from './dataSafety'
import type { AppSettings } from './settings'
import { buildAssetLifecycleReport } from './reportAssetLifecycle'
import { buildAuditActivityReport } from './reportAuditActivity'
import { buildSecurityExposureReport } from './reportSecurityExposure'
import { workspaceOrFallback } from './reportShared'
import { buildWorkspaceHealthReport } from './reportWorkspaceHealth'

export function buildWorkspaceHealthReportMarkdown(
  data: LocalFirstData,
  workspaceId: string,
  settings: Partial<AppSettings> = {},
  now = new Date().toISOString(),
  storageEstimate?: BrowserStorageEstimate | null,
) {
  const health = buildWorkspaceHealthReport(data, workspaceId, settings, now, storageEstimate)
  const assetLifecycle = buildAssetLifecycleReport(data, workspaceId, now)
  const exposure = buildSecurityExposureReport(data, workspaceId, now)
  const audit = buildAuditActivityReport(data, workspaceId, now)
  return [
    '# Workspace Health Report',
    '',
    `Workspace: ${health.workspaceName}`,
    `Scope: ${health.workspaceName} only`,
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    'Included: current workspace data only',
    'Excluded: all other workspaces',
    '',
    `Overall score: ${health.score}%`,
    '',
    '## Health Sections',
    '',
    ...health.sections.map((item) => `- [${item.severity}] ${item.label}: ${item.summary}. Action: ${item.recommendedAction}`),
    '',
    '## Top Actions',
    '',
    ...(health.topActions.length ? health.topActions.map((item) => `- ${item}`) : ['- No immediate actions.']),
    '',
    '## Asset Lifecycle',
    '',
    `- Replace soon: ${assetLifecycle.counts.replaceSoon}`,
    `- Missing serial: ${assetLifecycle.counts.missingSerial}`,
    `- Unknown owner: ${assetLifecycle.counts.unknownOwner}`,
    `- In repair: ${assetLifecycle.counts.inRepair}`,
    '',
    ...(assetLifecycle.items.slice(0, 20).map((item) => `- ${item.assetName}: ${item.reason}. ${item.recommendedAction}`)),
    '',
    '## Security / Exposure Documentation',
    '',
    exposure.note,
    '',
    ...(exposure.items.length ? exposure.items.slice(0, 20).map((item) => `- ${item.objectType} ${item.objectName}: ${item.category}. ${item.recommendedAction}`) : ['- No exposure documentation items found.']),
    '',
    '## Audit Activity',
    '',
    `Total local events: ${audit.totalEvents}`,
    '',
    ...(audit.recentEvents.length ? audit.recentEvents.slice(0, 20).map((event) => `- ${event.timestamp}: ${event.summary}`) : ['- No workspace activity recorded.']),
    '',
    '## Safety Notes',
    '',
    '- This report is generated locally in the browser.',
    '- It does not perform active scanning, monitoring or external discovery.',
    '- Do not store passwords, secrets, API keys, tokens or license keys in InfraBinder.',
  ].join('\n')
}

export function buildAssetLifecycleReportMarkdown(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()) {
  const workspace = workspaceOrFallback(data, workspaceId)
  const report = buildAssetLifecycleReport(data, workspaceId, now)
  return [
    '# Asset Lifecycle Report',
    '',
    `Workspace: ${workspace.name}`,
    `Scope: ${workspace.name} only`,
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    '',
    '## Counts',
    '',
    `- Replace soon: ${report.counts.replaceSoon}`,
    `- Warranty expired: ${report.counts.warrantyExpired}`,
    `- Missing serial: ${report.counts.missingSerial}`,
    `- Unassigned: ${report.counts.unassigned}`,
    `- In repair: ${report.counts.inRepair}`,
    `- Retired: ${report.counts.retired}`,
    `- Unknown owner: ${report.counts.unknownOwner}`,
    '',
    '## Findings',
    '',
    ...(report.items.length ? report.items.map((item) => `- ${item.assetName}: ${item.reason}. Impact: ${item.impact} Action: ${item.recommendedAction}`) : ['- No asset lifecycle findings.']),
  ].join('\n')
}

export function buildSecurityExposureReportMarkdown(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()) {
  const workspace = workspaceOrFallback(data, workspaceId)
  const report = buildSecurityExposureReport(data, workspaceId, now)
  return [
    '# Security Exposure Documentation Report',
    '',
    `Workspace: ${workspace.name}`,
    `Scope: ${workspace.name} only`,
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    '',
    report.note,
    '',
    '## Counts',
    '',
    ...Object.entries(report.counts).map(([category, count]) => `- ${category}: ${count}`),
    '',
    '## Documentation Items',
    '',
    ...(report.items.length ? report.items.map((item) => `- ${item.objectType} ${item.objectName}: ${item.category}. ${item.summary} Action: ${item.recommendedAction}`) : ['- No exposure documentation items found.']),
  ].join('\n')
}

export function buildAuditActivityReportMarkdown(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()) {
  const workspace = workspaceOrFallback(data, workspaceId)
  const report = buildAuditActivityReport(data, workspaceId, now)
  return [
    '# Audit Activity Report',
    '',
    `Workspace: ${workspace.name}`,
    `Scope: ${workspace.name} only`,
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    '',
    `Total events: ${report.totalEvents}`,
    '',
    '## Events by Action',
    '',
    ...(Object.entries(report.byAction).length ? Object.entries(report.byAction).map(([action, count]) => `- ${action}: ${count}`) : ['- No activity counts.']),
    '',
    '## Recent Activity',
    '',
    ...(report.recentEvents.length ? report.recentEvents.map((event) => `- ${event.timestamp}: [${event.action}] ${event.summary}`) : ['- No workspace activity recorded.']),
    '',
    '## Notes',
    '',
    '- This audit report is local and not tamper-proof.',
    '- No sensitive field-level diffs are stored.',
  ].join('\n')
}
