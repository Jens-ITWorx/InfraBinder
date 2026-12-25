import type { AuditEvent } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { AppSettings } from './settings'
import { formatBytes } from './browserFiles'

export type DataSafetyLevel = 'ok' | 'warning' | 'critical' | 'unknown'

export interface DataSafetyBackupStatus {
  status: DataSafetyLevel
  label: string
  message: string
  daysSinceBackup?: number
  changesSinceBackup: number
  lastExportAt?: string
  lastImportAt?: string
}

export interface DataSafetyStatus {
  backup: DataSafetyBackupStatus
  storage: {
    status: DataSafetyLevel
    message: string
    usage?: number
    quota?: number
    percentage?: number
  }
  counts: DataSafetyObjectCounts
}

export interface DataSafetyObjectCounts {
  workspaces: number
  assets: number
  attachments: number
  networkObjects: number
  vendorsContractsLicenses: number
  documents: number
  tagsTemplates: number
  auditEvents: number
}

export interface BrowserStorageEstimate {
  usage?: number
  quota?: number
}

const warningBackupAgeDays = 14
const criticalBackupAgeDays = 30
const criticalChangeCount = 20

export function buildDataSafetyStatus(
  data: LocalFirstData,
  settings: AppSettings,
  now = new Date().toISOString(),
  storageEstimate?: BrowserStorageEstimate | null,
): DataSafetyStatus {
  return {
    backup: buildBackupStatus(data.auditEvents ?? [], settings, now, data.workspaces.length),
    storage: buildStorageHealth(storageEstimate),
    counts: countDataSafetyObjects(data),
  }
}

export function countDataSafetyObjects(data: LocalFirstData): DataSafetyObjectCounts {
  return {
    workspaces: data.workspaces.length,
    assets: data.assets.length,
    attachments: data.attachments.length,
    networkObjects: data.networkObjects.length + data.racks.length + data.rackUnits.length,
    vendorsContractsLicenses: data.vendors.length + data.contracts.length + data.licenses.length,
    documents: data.documents.length + data.documentVersions.length + data.packExports.length + data.procedureRuns.length + data.commandSnippets.length,
    tagsTemplates: data.tags.length + data.savedViews.length + data.templates.length,
    auditEvents: data.auditEvents.length,
  }
}

export function buildDataSafetyReportMarkdown(
  data: LocalFirstData,
  settings: AppSettings,
  storageEstimate?: BrowserStorageEstimate | null,
  now = new Date().toISOString(),
) {
  const status = buildDataSafetyStatus(data, settings, now, storageEstimate)
  const storageLine = storageEstimateLabel(storageEstimate)
  return [
    '# InfraBinder Data Safety Report',
    '',
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    'Scope: local browser profile',
    '',
    '## Backup Health',
    '',
    `Backup status: ${status.backup.label}`,
    `Message: ${status.backup.message}`,
    `Last export: ${status.backup.lastExportAt ?? 'Not recorded'}`,
    `Last import: ${status.backup.lastImportAt ?? 'Not recorded'}`,
    `Changes since backup: ${status.backup.changesSinceBackup}`,
    '',
    '## Storage Health',
    '',
    `Storage estimate: ${storageLine}`,
    `Storage status: ${status.storage.status}`,
    `Storage message: ${status.storage.message}`,
    '',
    '## Object Counts',
    '',
    `- Workspaces: ${status.counts.workspaces}`,
    `- Assets: ${status.counts.assets}`,
    `- Attachments: ${status.counts.attachments}`,
    `- Network/rack objects: ${status.counts.networkObjects}`,
    `- Vendors/contracts/licenses: ${status.counts.vendorsContractsLicenses}`,
    `- Documents/versions/pack history/procedure commands: ${status.counts.documents}`,
    `- Tags/templates/saved views: ${status.counts.tagsTemplates}`,
    `- Audit events: ${status.counts.auditEvents}`,
    '',
    '## Notes',
    '',
    '- No backend, accounts or server-side backup is included.',
    '- JSON attachment exports are metadata-only.',
    '- ZIP exports include attachment files only while the local browser blob is still available.',
    '- Do not store passwords, secrets, API keys, tokens or license keys in InfraBinder.',
  ].join('\n')
}

export function storageEstimateLabel(estimate?: BrowserStorageEstimate | null) {
  if (!estimate?.usage) return 'Not available'
  return `${formatBytes(estimate.usage)} used${estimate.quota ? ` of ${formatBytes(estimate.quota)}` : ''}`
}

/** A report restores nothing, and the export of one workspace covers the store only when it is the only one. */
export function isFullBackup(summary: string, workspaceCount: number) {
  return /all-(?:workspaces|data) (?:json )?(?:export|backup)/i.test(summary)
    || (workspaceCount === 1 && /workspace json export/i.test(summary))
}

function buildBackupStatus(allEvents: AuditEvent[], settings: AppSettings, now: string, workspaceCount: number): DataSafetyBackupStatus {
  const events = allEvents.filter((event) => event.action !== 'export' || isFullBackup(event.summary, workspaceCount))
  const lastExport = newestEvent(events, 'export')?.timestamp ?? settings.lastBackupAt
  const lastImport = newestEvent(events, 'import')?.timestamp

  if (!lastExport) {
    return {
      status: 'critical',
      label: 'Critical',
      message: 'No all-data export has been recorded. Download a backup before relying on browser-local data.',
      changesSinceBackup: events.filter((event) => event.action !== 'export').length,
      lastImportAt: lastImport,
    }
  }

  const daysSinceBackup = Math.max(0, Math.floor((Date.parse(now) - Date.parse(lastExport)) / 86_400_000))
  const changesSinceBackup = events.filter((event) => event.action !== 'export' && Date.parse(event.timestamp) > Date.parse(lastExport)).length
  if (!Number.isFinite(daysSinceBackup)) {
    return {
      status: 'unknown',
      label: 'Unknown',
      message: 'The last export timestamp could not be parsed.',
      changesSinceBackup,
      lastExportAt: lastExport,
      lastImportAt: lastImport,
    }
  }
  if (daysSinceBackup > criticalBackupAgeDays || changesSinceBackup >= criticalChangeCount) {
    return {
      status: 'critical',
      label: 'Critical',
      message: 'Backup is critically stale. Export all local data before further high-volume editing.',
      daysSinceBackup,
      changesSinceBackup,
      lastExportAt: lastExport,
      lastImportAt: lastImport,
    }
  }
  if (daysSinceBackup > warningBackupAgeDays || changesSinceBackup > 0) {
    return {
      status: 'warning',
      label: 'Warning',
      message: 'Backup recommended. There are local changes or the last backup is older than the recommended window.',
      daysSinceBackup,
      changesSinceBackup,
      lastExportAt: lastExport,
      lastImportAt: lastImport,
    }
  }
  return {
    status: 'ok',
    label: 'OK',
    message: 'Recent all-data export recorded.',
    daysSinceBackup,
    changesSinceBackup,
    lastExportAt: lastExport,
    lastImportAt: lastImport,
  }
}

function buildStorageHealth(estimate?: BrowserStorageEstimate | null): DataSafetyStatus['storage'] {
  if (!estimate?.usage || !estimate.quota) {
    return {
      status: 'unknown',
      message: 'Browser storage estimate is not available in this runtime.',
      usage: estimate?.usage,
      quota: estimate?.quota,
    }
  }
  const percentage = Math.round((estimate.usage / estimate.quota) * 100)
  if (percentage >= 90) return { status: 'critical', message: 'Browser storage usage is high. Export a backup and consider archiving old attachments.', usage: estimate.usage, quota: estimate.quota, percentage }
  if (percentage >= 70) return { status: 'warning', message: 'Browser storage is filling up. Keep backups current.', usage: estimate.usage, quota: estimate.quota, percentage }
  return { status: 'ok', message: 'Browser storage estimate is within a comfortable range.', usage: estimate.usage, quota: estimate.quota, percentage }
}

function newestEvent(events: AuditEvent[], action: AuditEvent['action']) {
  return events
    .filter((event) => event.action === action)
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))[0]
}
