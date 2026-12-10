import { Copy, Download, FileArchive, RefreshCcw } from 'lucide-react'

export function ExportActionsList({
  onDownloadWorkspaceJson,
  onDownloadAllJson,
  onDownloadWorkspaceCsvPack,
  onDownloadCsvTemplatePack,
  onCopyWorkspaceJson,
  onOpenPackBuilder,
  onRestoreSample,
}: {
  onDownloadWorkspaceJson: () => void
  onDownloadAllJson: () => void
  onDownloadWorkspaceCsvPack: () => void
  onDownloadCsvTemplatePack: () => void
  onCopyWorkspaceJson: () => void
  onOpenPackBuilder: () => void
  onRestoreSample: () => void
}) {
  return (
    <div className="space-y-2">
      <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" onClick={onDownloadWorkspaceJson}><Download size={15} /> Download workspace JSON</button>
      <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadAllJson}><Download size={15} /> Download all local JSON</button>
      <button data-testid="download-workspace-csv-pack" className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadWorkspaceCsvPack}><Download size={15} /> Download workspace CSV pack</button>
      <button data-testid="download-csv-template-pack" className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadCsvTemplatePack}><Download size={15} /> Download CSV templates</button>
      <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onCopyWorkspaceJson}><Copy size={15} /> Copy workspace JSON</button>
      <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onOpenPackBuilder}><FileArchive size={15} /> Export documentation pack</button>
      <button data-testid="reset-demo-open-import" className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50" onClick={onRestoreSample}><RefreshCcw size={15} /> Restore sample data</button>
    </div>
  )
}

export function ExportScopeNotice() {
  return (
    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
      <div><strong>Included: current workspace data only.</strong></div>
      <div>Excluded: all other workspaces.</div>
      <div>Exports contain workspace context and should only be shared within the correct support team. InfraBinder does not store passwords, secrets, API keys or tokens.</div>
      <div>JSON backups include attachment metadata only; local file blobs are not embedded in JSON.</div>
      <div>ZIP packs include attachment files only when the local browser blob is still available.</div>
    </div>
  )
}
