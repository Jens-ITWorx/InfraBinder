import type { AppSettings } from '../../lib/settings'
import { formatDateLabel } from '../../lib/browserFiles'
import { summarizeImportSnapshot } from '../../lib/importSnapshots'
import { EmptyState } from '../../components/panels/EmptyState'
import { SettingsSection } from './SettingsPrimitives'

export function ImportSnapshotsPanel({
  settings,
  onRestoreImportSnapshot,
  onDeleteImportSnapshot,
}: {
  settings: AppSettings
  onRestoreImportSnapshot: (snapshotId: string) => void
  onDeleteImportSnapshot: (snapshotId: string) => void
}) {
  return (
    <SettingsSection title="Import Rollback Snapshots" description="InfraBinder keeps up to three local pre-import snapshots so replace or merge imports can be rolled back.">
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-900">
        Snapshots are stored in this browser profile only. Export a JSON backup for a portable copy before large imports.
      </div>
      <div className="mt-3 grid gap-2">
        {settings.importSnapshots.map((snapshot) => (
          <div key={snapshot.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">{formatDateLabel(snapshot.createdAt, 'Unknown snapshot')}</div>
                <div className="mt-1 text-xs leading-5 text-slate-600">{summarizeImportSnapshot(snapshot)}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50" onClick={() => onRestoreImportSnapshot(snapshot.id)}>Restore</button>
                <button className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50" onClick={() => onDeleteImportSnapshot(snapshot.id)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
        {!settings.importSnapshots.length && <EmptyState text="No import snapshots yet. A snapshot is created automatically before merge, replace or single-workspace imports." />}
      </div>
    </SettingsSection>
  )
}
