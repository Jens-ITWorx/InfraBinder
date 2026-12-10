import { Download, FileArchive, RefreshCcw } from 'lucide-react'
import { SettingsSection } from './SettingsPrimitives'

export function BackupRestorePanel({
  onDownloadAllJson,
  onDownloadWorkspaceJson,
  onOpenPackBuilder,
  onRestoreSample,
}: {
  onDownloadAllJson: () => void
  onDownloadWorkspaceJson: () => void
  onOpenPackBuilder: () => void
  onRestoreSample: () => void
}) {
  return (
    <SettingsSection title="Backup & Restore" description="Export local data, import backups or restore the bundled fictitious sample workspaces.">
      <div className="grid gap-2 md:grid-cols-2">
        <button className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" onClick={onDownloadAllJson}><Download size={15} /> Export all data JSON</button>
        <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadWorkspaceJson}><Download size={15} /> Export current workspace JSON</button>
        <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onOpenPackBuilder}><FileArchive size={15} /> Open pack builder</button>
        <button data-testid="sample-restore-open-settings" className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50" onClick={onRestoreSample}><RefreshCcw size={15} /> Restore sample data</button>
      </div>
      <div className="mt-3 rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs leading-5 text-rose-800">
        Restore and import actions replace local data in this browser. Export a JSON backup first when you care about current local edits.
      </div>
    </SettingsSection>
  )
}
