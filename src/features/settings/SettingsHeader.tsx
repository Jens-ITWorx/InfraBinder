import type { DataSafetyStatus } from '../../lib/dataSafety'
import { APP_RELEASE_LABEL } from '../../lib/release'
import { PageHeader } from '../../components/panels/PageHeader'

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
  const backupNeedsReview = dataSafety.backup.status === 'critical' || dataSafety.backup.status === 'warning'
  return (
    <>
      <PageHeader title="Settings" description="Product settings, local data management and safety guardrails for this browser." />
      {status && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{status}</div>}
      <dl className="ib-signal-strip mb-5" aria-label="Local data status">
        <div data-tone={dataSafety.backup.status === 'critical' ? 'danger' : dataSafety.backup.status === 'warning' ? 'warning' : undefined}>
          <dt>Backup</dt>
          <dd>
            <button type="button" className="ib-strip-link" onClick={onOpenBackup} aria-label={`Open backup and safety settings. Current status: ${dataSafety.backup.label}`}>
              {dataSafety.backup.label}{backupNeedsReview ? ' · review now' : ''}
            </button>
          </dd>
        </div>
        <div data-tone={dataSafety.storage.status === 'ok' ? undefined : 'warning'}>
          <dt>Storage</dt>
          <dd>{dataSafety.storage.status}</dd>
        </div>
        <div>
          <dt>Workspace</dt>
          <dd>{workspaceName}</dd>
        </div>
        <div>
          <dt>Release</dt>
          <dd>{APP_RELEASE_LABEL.replace('InfraBinder ', '')}</dd>
        </div>
      </dl>
    </>
  )
}
