import type { ImportPlan, ImportPreview, ImportReport } from '../../lib/importExport'
import { importModeDescription, importModeLabel, importModes, isWorkspaceMode } from './importMode'

export function ImportModePanel({
  pending,
  selectedWorkspaceId,
  onChange,
}: {
  pending: { preview: ImportPreview; mode: ImportPlan['mode']; workspaceId?: string }
  selectedWorkspaceId: string
  onChange: (patch: Partial<{ mode: ImportPlan['mode']; workspaceId?: string }>) => void
}) {
  const secrets = pending.preview.secretLocations.length
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Import mode</span>
        <select data-testid="import-mode-select" className="input" value={pending.mode} onChange={(event) => onChange({ mode: event.target.value as ImportPlan['mode'] })}>
          {importModes.map((mode) => <option key={mode} value={mode}>{importModeLabel(mode)}</option>)}
        </select>
      </label>
      {isWorkspaceMode(pending.mode) && (
        <label className="mt-3 block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Workspace</span>
          <select data-testid="import-workspace-select" className="input" value={selectedWorkspaceId} onChange={(event) => onChange({ workspaceId: event.target.value })}>
            {pending.preview.workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </select>
        </label>
      )}
      <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs leading-5 text-slate-700">{importModeDescription(pending.mode)}</p>
      <p className={`mt-2 rounded-lg border p-2 text-xs leading-5 ${secrets ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-100 bg-emerald-50 text-emerald-800'}`}>
        {secrets ? `Secret check: ${secrets} record${secrets === 1 ? '' : 's'} may contain a password or key. See the warnings.` : 'Secret check: nothing found'}
      </p>
    </div>
  )
}

export function ImportResultReport({ report, selectedWorkspaceName }: { report: ImportReport; selectedWorkspaceName: string }) {
  return (
    <div data-testid="import-result-report" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-900">
      <strong>{importModeLabel(report.mode)} completed.</strong>
      <div>Created: {report.createdCount} - Updated: {report.updatedCount} - Skipped: {report.skippedCount} - Conflicts: {report.conflictCount}</div>
      <div>Workspace affected: {report.affectedWorkspaces.join(', ') || selectedWorkspaceName}</div>
    </div>
  )
}
