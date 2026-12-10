import type { LocalFirstData } from '../types/dataContracts'
import { buildDataSafetyStatus, storageEstimateLabel, type BrowserStorageEstimate, type DataSafetyLevel } from './dataSafety'
import type { AppSettings } from './settings'

export interface PlatformHealthItem {
  id: 'backup' | 'storage' | 'workspace-isolation' | 'exports' | 'attachments' | 'qa-coverage'
  label: string
  status: Exclude<DataSafetyLevel, 'unknown'> | 'unknown'
  message: string
}

export interface PlatformHealthSummary {
  overallStatus: PlatformHealthItem['status']
  items: PlatformHealthItem[]
}

export interface BackupReminder {
  status: 'due' | 'scheduled'
  reminderDays: number
  lastBackupAt?: string
  nextBackupDueAt?: string
  message: string
}

export function buildBackupReminder(settings: AppSettings, now = new Date().toISOString()): BackupReminder {
  const reminderDays = Math.max(1, Math.round(settings.backupReminderDays || 14))
  if (!settings.lastBackupAt) {
    return {
      status: 'due',
      reminderDays,
      message: 'No backup has been recorded yet. Export all local data before relying on browser storage.',
    }
  }

  const lastBackup = Date.parse(settings.lastBackupAt)
  if (!Number.isFinite(lastBackup)) {
    return {
      status: 'due',
      reminderDays,
      lastBackupAt: settings.lastBackupAt,
      message: 'The last backup date could not be read. Export a fresh backup.',
    }
  }

  const nextDue = new Date(lastBackup + reminderDays * 86_400_000).toISOString()
  const due = Date.parse(now) >= Date.parse(nextDue)
  return {
    status: due ? 'due' : 'scheduled',
    reminderDays,
    lastBackupAt: settings.lastBackupAt,
    nextBackupDueAt: nextDue,
    message: due
      ? `Backup reminder is due. Last backup was recorded ${reminderDays}+ days ago.`
      : `Next local backup reminder is scheduled for ${nextDue}.`,
  }
}

export function buildPlatformHealthSummary(
  data: LocalFirstData,
  settings: AppSettings,
  now = new Date().toISOString(),
  storageEstimate?: BrowserStorageEstimate | null,
): PlatformHealthSummary {
  const dataSafety = buildDataSafetyStatus(data, settings, now, storageEstimate)
  const activeWorkspaces = data.workspaces.filter((workspace) => !workspace.archivedAt).length
  const attachmentRefs = data.attachments.filter((attachment) => !attachment.archivedAt && (attachment.storageRef || attachment.blobDataUrl)).length
  const recentExports = data.auditEvents.filter((event) => event.action === 'export').length
  const items: PlatformHealthItem[] = [
    {
      id: 'backup',
      label: 'Backup readiness',
      status: dataSafety.backup.status,
      message: dataSafety.backup.message,
    },
    {
      id: 'storage',
      label: 'Browser storage',
      status: dataSafety.storage.status,
      message: dataSafety.storage.message,
    },
    {
      id: 'workspace-isolation',
      label: 'Workspace isolation',
      status: activeWorkspaces ? 'ok' : 'critical',
      message: activeWorkspaces ? `${activeWorkspaces} active workspaces are scoped locally.` : 'No active workspace is available.',
    },
    {
      id: 'exports',
      label: 'Export workflow',
      status: recentExports ? 'ok' : 'warning',
      message: recentExports ? `${recentExports} export events recorded locally.` : 'No export activity recorded yet.',
    },
    {
      id: 'attachments',
      label: 'Attachment evidence',
      status: 'ok',
      message: attachmentRefs ? `${attachmentRefs} active attachment references can be included in documentation packs while blobs exist.` : 'No active attachment blob references found.',
    },
    {
      id: 'qa-coverage',
      label: 'QA coverage',
      status: 'ok',
      message: 'verify runs unit tests, lint, production build and full browser QA.',
    },
  ]

  return {
    overallStatus: summarizeHealth(items),
    items,
  }
}

export function buildQaEvidenceMarkdown(
  data: LocalFirstData,
  settings: AppSettings,
  now = new Date().toISOString(),
  storageEstimate?: BrowserStorageEstimate | null,
) {
  const summary = buildPlatformHealthSummary(data, settings, now, storageEstimate)
  const reminder = buildBackupReminder(settings, now)
  const lines = [
    '# InfraBinder QA Evidence',
    '',
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    'Scope: local browser profile',
    '',
    '## Release Gate',
    '',
    '- npm run verify',
    '- npm run scan:secrets',
    '- npm run check:architecture',
    '- npm run check:selfhost',
    '- git diff --check',
    '',
    '## Platform Health',
    '',
    `Overall status: ${summary.overallStatus}`,
    `Storage estimate: ${storageEstimateLabel(storageEstimate)}`,
    `Backup reminder: ${reminder.message}`,
    '',
    ...summary.items.flatMap((item) => [
      `### ${item.label}`,
      '',
      `Status: ${item.status}`,
      item.message,
      '',
    ]),
    '## Verified Product Areas',
    '',
    '- Workspace isolation',
    '- Search and advanced filters',
    '- Import/export and sample restore',
    '- Attachments and documentation packs',
    '- Vendors, network documentation, templates, documents, tags and field mode',
    '- Mobile 390x844 overflow regression',
    '',
    '## Scope Guardrails',
    '',
    '- No backend, authentication, accounts, live API connectors or provider-backed AI are included.',
    '- JSON attachment export is metadata-only.',
    '- ZIP packs include attachment files only while the local browser blob exists.',
  ]

  return lines.join('\n')
}

function summarizeHealth(items: PlatformHealthItem[]): PlatformHealthItem['status'] {
  if (items.some((item) => item.status === 'critical')) return 'critical'
  if (items.some((item) => item.status === 'warning')) return 'warning'
  if (items.some((item) => item.status === 'unknown')) return 'unknown'
  return 'ok'
}
