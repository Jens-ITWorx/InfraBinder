import type { Workspace } from '../../types'
import { type buildStorageStatus } from '../../lib/settings'
import { type buildDataSafetyStatus } from '../../lib/dataSafety'
import { type buildPlatformHealthSummary } from '../../lib/platformReadiness'
import { type buildAttachmentStorageReport } from '../../lib/attachmentStorage'
import { formatBytes, formatDateLabel } from '../../lib/browserFiles'
import { Badge } from '../../components/panels/StatusBadge'
import { dataSafetyToneClass } from './settingsToneHelpers'
import { PlatformHealthRow, SettingLine, SettingsSection } from './SettingsPrimitives'

type StorageEstimate = { usage?: number; quota?: number } | null

export function SettingsOverviewTab({
  workspace,
  storageStatus,
  storageEstimate,
  dataSafety,
  platformHealth,
  attachmentStorage,
  onRefreshAttachmentStorage,
  onOpenAttachmentCleanup,
}: {
  workspace: Workspace
  storageStatus: ReturnType<typeof buildStorageStatus>
  storageEstimate: StorageEstimate
  dataSafety: ReturnType<typeof buildDataSafetyStatus>
  platformHealth: ReturnType<typeof buildPlatformHealthSummary>
  attachmentStorage: ReturnType<typeof buildAttachmentStorageReport>
  onRefreshAttachmentStorage: () => void
  onOpenAttachmentCleanup: () => void
}) {
  return (
    <>
      <SettingsSection title="General" description="InfraBinder runs local-first in this browser. Workspaces separate customer or environment context.">
        <div className="grid gap-2 text-sm text-slate-700">
          <SettingLine label="Active workspace" value={workspace.name} />
          <SettingLine label="Product mode" value="Local-first documentation hub" />
          <SettingLine label="Starter data" value="Fictitious onboarding workspaces available" />
        </div>
      </SettingsSection>

      <SettingsSection title="Data Storage" description="This data is stored locally in the browser profile. Backups are local files you download.">
        <div className="grid gap-2 text-sm text-slate-700">
          <SettingLine label="Storage mode" value={storageStatus.storageMode} />
          <SettingLine label="Data version" value={`v${storageStatus.dataVersion}`} />
          <SettingLine label="Workspaces" value={String(storageStatus.workspacesCount)} />
          <SettingLine label="Total objects" value={String(storageStatus.totalObjects)} />
          <SettingLine label="Estimated storage" value={storageEstimate?.usage ? `${formatBytes(storageEstimate.usage)} used${storageEstimate.quota ? ` of ${formatBytes(storageEstimate.quota)}` : ''}` : 'Not available'} />
          <SettingLine label="Last saved" value={formatDateLabel(storageStatus.lastSavedAt, 'Not recorded')} />
          <SettingLine label="Last export/backup" value={formatDateLabel(storageStatus.lastBackupAt, 'Not recorded')} />
          <SettingLine label="Migration info" value="v3 local schema normalized on load" />
        </div>
        <div className={`mt-3 rounded-lg border p-3 text-xs leading-5 ${dataSafetyToneClass(dataSafety.backup.status)}`}>
          {dataSafety.backup.message} Browser storage is convenient for local-first work, but it is not a shared database.
        </div>
      </SettingsSection>

      <SettingsSection title="Platform Health" description="A compact local readiness check for daily use and handover confidence.">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge tone={platformHealth.overallStatus === 'ok' ? 'green' : platformHealth.overallStatus === 'critical' ? 'red' : 'amber'}>
            Overall: {platformHealth.overallStatus}
          </Badge>
          <span className="text-xs text-slate-500">Local checks only - no server or API dependency.</span>
        </div>
        <div className="grid gap-2">
          {platformHealth.items.map((item) => <PlatformHealthRow key={item.id} item={item} />)}
        </div>
      </SettingsSection>

      <SettingsSection title="Attachment Storage" description="Attachment metadata lives in InfraBinder data. File blobs are stored separately in local browser IndexedDB.">
        <div className="grid gap-2 text-sm text-slate-700">
          <SettingLine label="Attachment metadata" value={String(attachmentStorage.metadataCount)} />
          <SettingLine label="Blob records" value={String(attachmentStorage.blobRecordCount)} />
          <SettingLine label="Metadata file size" value={formatBytes(attachmentStorage.metadataSize)} />
          <SettingLine label="Blob store size" value={formatBytes(attachmentStorage.blobSize)} />
          <SettingLine label="Missing blob refs" value={String(attachmentStorage.missingBlobAttachmentIds.length)} />
          <SettingLine label="Orphaned blobs" value={String(attachmentStorage.orphanedBlobIds.length)} />
        </div>
        <div className="mt-3 space-y-2">
          <button className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onRefreshAttachmentStorage}>Refresh attachment storage</button>
          <button className="w-full rounded-lg border border-amber-200 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-50" disabled={!attachmentStorage.orphanedBlobIds.length} onClick={onOpenAttachmentCleanup}>Clean orphaned blob records</button>
        </div>
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
          JSON backups include attachment metadata only; local file blobs are not embedded in JSON. ZIP packs include attachment files only when the local browser blob is still available.
        </div>
      </SettingsSection>
    </>
  )
}
