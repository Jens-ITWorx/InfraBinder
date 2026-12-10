import type { Workspace } from '../../types'
import type { BackupPayload } from '../../lib/importExport'
import { formatBytes } from '../../lib/browserFiles'
import { Badge } from '../../components/panels/StatusBadge'
import { PreviewMetric } from './SettingsPrimitives'
import type { ImportExportMobileSection } from './settingsImportExportTypes'

export function WorkspaceExportPreviewPanel({
  workspace,
  mobileSection,
  workspaceBackup,
  exportData,
  showRawExport,
  onToggleRawExport,
}: {
  workspace: Workspace
  mobileSection: ImportExportMobileSection
  workspaceBackup: BackupPayload
  exportData: string
  showRawExport: boolean
  onToggleRawExport: () => void
}) {
  return (
    <div className={`min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${mobileSection === 'preview' ? 'block' : 'hidden'} md:block`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-950">Workspace export preview</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Keep the raw JSON collapsed during normal use. Download or copy the workspace backup from the actions panel; open this preview only when you need to inspect the file.
          </p>
        </div>
        <Badge tone="blue">{formatBytes(new Blob([exportData]).size)}</Badge>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <PreviewMetric label="Workspace" value={workspace.name} />
        <PreviewMetric label="Objects" value={String(Object.values(workspaceBackup.data).reduce<number>((total, value) => total + (Array.isArray(value) ? value.length : 0), 0))} />
        <PreviewMetric label="Attachments" value="Metadata only" />
      </div>
      <button
        type="button"
        className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        onClick={onToggleRawExport}
        aria-expanded={showRawExport}
      >
        {showRawExport ? 'Hide raw JSON preview' : 'Show raw JSON preview'}
      </button>
      {showRawExport && (
        <pre className="mt-4 max-h-[520px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-950 p-4 text-xs leading-5 text-slate-100">{exportData}</pre>
      )}
    </div>
  )
}
