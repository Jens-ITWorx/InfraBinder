import { useState } from 'react'
import { Database } from 'lucide-react'
import type { ImportPlan, ImportPreview, ImportReport } from '../../lib/importExport'
import { SettingLine } from './SettingsPrimitives'
import { importModeLabel } from './importMode'
import {
  ImportModePanel,
  ImportPreviewBody,
  ImportPreviewTabs,
  ImportResultReport,
  type ImportPreviewTab,
} from './ImportConfirmDialogSections'

export function ImportConfirmDialog({
  pending,
  onChange,
  onCancel,
  onConfirm,
}: {
  pending: { preview: ImportPreview; mode: ImportPlan['mode']; workspaceId?: string; report?: ImportReport }
  onChange: (patch: Partial<{ mode: ImportPlan['mode']; workspaceId?: string }>) => void
  onCancel: () => void
  onConfirm: () => void
}) {
  const { preview, report } = pending
  const [activeTab, setActiveTab] = useState<ImportPreviewTab>('summary')
  const selectedWorkspaceId = pending.workspaceId ?? preview.workspaces[0]?.id ?? ''
  const selectedWorkspaceName = preview.workspaces.find((workspace) => workspace.id === selectedWorkspaceId)?.name ?? preview.workspaceName ?? 'Selected workspace'
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="import-confirm-title" data-testid="import-confirm-dialog">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700"><Database size={18} /></span>
          <div>
            <h2 id="import-confirm-title" className="text-lg font-semibold text-slate-950">Import preview</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Review the backup contents, conflicts and import mode before changing local browser data.</p>
          </div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <SettingLine label="Scope" value={preview.scope} />
          <SettingLine label="Data version" value={`v${preview.dataVersion}`} />
          <SettingLine label="Workspaces" value={String(preview.counts.workspaces)} />
          <SettingLine label="Objects" value={String(preview.totalObjects)} />
        </div>
        {preview.workspaceName && <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">Workspace backup: {preview.workspaceName}</div>}
        <ImportPreviewTabs activeTab={activeTab} preview={preview} onTabChange={setActiveTab} />
        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
          <ImportPreviewBody activeTab={activeTab} preview={preview} />
          <ImportModePanel pending={pending} selectedWorkspaceId={selectedWorkspaceId} onChange={onChange} />
        </div>
        {report && <ImportResultReport report={report} selectedWorkspaceName={selectedWorkspaceName} />}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" data-testid="import-confirm-cancel" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={onCancel}>{report ? 'Close' : 'Cancel import'}</button>
          {!report && <button type="button" data-testid="import-confirm-apply" className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${pending.mode === 'replace' ? 'bg-rose-700 hover:bg-rose-600' : 'bg-slate-900 hover:bg-slate-800'}`} onClick={onConfirm}>{importModeLabel(pending.mode)}</button>}
        </div>
      </div>
    </div>
  )
}
