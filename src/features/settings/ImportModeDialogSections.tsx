import type { ImportPlan, ImportPreview, ImportReport } from '../../lib/importExport'
import { importModeLabel } from './importMode'

export function ImportModePanel({
  pending,
  selectedWorkspaceId,
  onChange,
}: {
  pending: { preview: ImportPreview; mode: ImportPlan['mode']; workspaceId?: string }
  selectedWorkspaceId: string
  onChange: (patch: Partial<{ mode: ImportPlan['mode']; workspaceId?: string }>) => void
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Import mode</span>
        <select data-testid="import-mode-select" className="input" value={pending.mode} onChange={(event) => onChange({ mode: event.target.value as ImportPlan['mode'] })}>
          <option value="merge-new">Merge new records only</option>
          <option value="skip-conflicts">Skip conflicts</option>
          <option value="merge-overwrite">Merge and overwrite conflicts</option>
          <option value="single-workspace">Import single workspace</option>
          <option value="import-as-new-workspace">Import as new workspace</option>
          <option value="replace">Replace all local data</option>
        </select>
      </label>
      {(pending.mode === 'single-workspace' || pending.mode === 'import-as-new-workspace') && (
        <label className="mt-3 block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Workspace</span>
          <select data-testid="import-workspace-select" className="input" value={selectedWorkspaceId} onChange={(event) => onChange({ workspaceId: event.target.value })}>
            {pending.preview.workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </select>
        </label>
      )}
      <div className="mt-3 rounded-lg border border-emerald-100 bg-emerald-50 p-2 text-xs font-medium text-emerald-800">No-secrets scan: {pending.preview.noSecrets.status}</div>
      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs leading-5 text-slate-600">
        Merge new and skip-conflicts never overwrite local records. Overwrite mode is explicit and should only be used after reviewing conflicts.
      </div>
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
