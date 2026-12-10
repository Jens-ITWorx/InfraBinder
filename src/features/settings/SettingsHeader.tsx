import type { DataSafetyStatus } from '../../lib/dataSafety'
import { APP_RELEASE_LABEL } from '../../lib/release'
import { PageHeader } from '../../components/panels/PageHeader'
import { dataSafetyTone } from './settingsToneHelpers'
import { SettingsStatusCard } from './SettingsPrimitives'

export function SettingsHeader({
  workspaceName,
  dataSafety,
  status,
  onOpenBackup,
}: {
  workspaceName: string
  dataSafety: DataSafetyStatus
  status: string
  onOpenBackup: () => void
}) {
  return (
    <>
      <PageHeader title="Settings" description="Product settings, local data management and safety guardrails for this browser." />
      {status && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{status}</div>}
      <div className="mb-5 grid gap-3 md:grid-cols-4">
        <button type="button" className="min-w-0 text-left" onClick={onOpenBackup} aria-label={`Open backup and safety settings. Current status: ${dataSafety.backup.label}`}>
          <SettingsStatusCard label="Backup — review now" value={dataSafety.backup.label} tone={dataSafetyTone(dataSafety.backup.status)} />
        </button>
        <SettingsStatusCard label="Storage" value={dataSafety.storage.status} tone={dataSafety.storage.status === 'ok' ? 'green' : 'amber'} />
        <SettingsStatusCard label="Active workspace" value={workspaceName} tone="blue" />
        <SettingsStatusCard label="Release" value={APP_RELEASE_LABEL.replace('InfraBinder ', '')} tone="slate" />
      </div>
    </>
  )
}
