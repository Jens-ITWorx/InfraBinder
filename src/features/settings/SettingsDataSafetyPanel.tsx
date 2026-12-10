import { CalendarCheck, Download, ShieldCheck } from 'lucide-react'
import type { AppSettings } from '../../lib/settings'
import type { buildDataSafetyStatus } from '../../lib/dataSafety'
import { storageEstimateLabel } from '../../lib/dataSafety'
import type { buildBackupReminder } from '../../lib/platformReadiness'
import { formatDateLabel } from '../../lib/browserFiles'
import { DataSafetyCount, SettingLine, SettingsSection } from './SettingsPrimitives'

type StorageEstimate = { usage?: number; quota?: number } | null

export function DataSafetyPanel({
  dataSafety,
  storageEstimate,
  settings,
  backupReminder,
  onBackupReminderChange,
  onDownloadDataSafetyReport,
  onDownloadQaEvidenceReport,
}: {
  dataSafety: ReturnType<typeof buildDataSafetyStatus>
  storageEstimate: StorageEstimate
  settings: AppSettings
  backupReminder: ReturnType<typeof buildBackupReminder>
  onBackupReminderChange: (days: number) => void
  onDownloadDataSafetyReport: () => void
  onDownloadQaEvidenceReport: () => void
}) {
  return (
    <SettingsSection title="Data Safety" description="Backup health, storage health and local object counts for this browser profile.">
      <div className="grid gap-2 text-sm text-slate-700">
        <SettingLine label="Backup Health" value={dataSafety.backup.label} />
        <SettingLine label="Changes since backup" value={String(dataSafety.backup.changesSinceBackup)} />
        <SettingLine label="Storage Health" value={dataSafety.storage.status} />
        <SettingLine label="Storage Estimate" value={storageEstimateLabel(storageEstimate)} />
        <SettingLine label="Export Status" value={dataSafety.backup.lastExportAt ? `Last export ${formatDateLabel(dataSafety.backup.lastExportAt, 'Unknown')}` : 'No export recorded'} />
        <SettingLine label="Import Status" value={dataSafety.backup.lastImportAt ? `Last import ${formatDateLabel(dataSafety.backup.lastImportAt, 'Unknown')}` : 'No import recorded'} />
        <SettingLine label="QA Evidence" value={settings.lastQaEvidenceAt ? `Last report ${formatDateLabel(settings.lastQaEvidenceAt, 'Unknown')}` : 'Not generated yet'} />
      </div>
      <div className={`mt-3 rounded-lg border p-3 text-[13px] leading-5 ${backupReminder.status === 'due' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
        <div className="flex items-start gap-2">
          <CalendarCheck size={16} className="mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">Local backup reminder: {backupReminder.status === 'due' ? 'Due' : 'Scheduled'}</div>
            <div>{backupReminder.message}</div>
          </div>
        </div>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide">Reminder interval</span>
          <select className="input" value={settings.backupReminderDays} onChange={(event) => onBackupReminderChange(Number(event.target.value))}>
            <option value={7}>Every 7 days</option>
            <option value={14}>Every 14 days</option>
            <option value={30}>Every 30 days</option>
            <option value={60}>Every 60 days</option>
          </select>
        </label>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <DataSafetyCount label="Workspaces" value={dataSafety.counts.workspaces} />
        <DataSafetyCount label="Assets" value={dataSafety.counts.assets} />
        <DataSafetyCount label="Attachments" value={dataSafety.counts.attachments} />
        <DataSafetyCount label="Network objects" value={dataSafety.counts.networkObjects} />
        <DataSafetyCount label="Vendors / contracts / licenses" value={dataSafety.counts.vendorsContractsLicenses} />
        <DataSafetyCount label="Documents / pack history" value={dataSafety.counts.documents} />
        <DataSafetyCount label="Tags / templates / views" value={dataSafety.counts.tagsTemplates} />
        <DataSafetyCount label="Audit events" value={dataSafety.counts.auditEvents} />
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button data-testid="download-data-safety-report" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadDataSafetyReport}><Download size={15} /> Data Safety Report.md</button>
        <button data-testid="download-qa-evidence-report" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-medium text-indigo-800 hover:bg-indigo-50" onClick={onDownloadQaEvidenceReport}><ShieldCheck size={15} /> QA Evidence.md</button>
      </div>
    </SettingsSection>
  )
}
