import { previewRows } from '../../lib/csvPreview'
import { buildNetworkCsvImportPreview } from '../../lib/networkCsvImport'
import { Badge } from '../../components/panels/StatusBadge'

export function NetworkCsvPreview({ preview }: { preview: ReturnType<typeof buildNetworkCsvImportPreview> }) {
  const { shown, note } = previewRows(preview.rows)
  return (
    <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
        <div><strong>{preview.importableRows}</strong> importable rows</div>
        <div><strong>{preview.skippedRows}</strong> skipped rows</div>
        <div><strong>{preview.warningRows}</strong> rows with warnings</div>
        <div><strong>{preview.errorRows}</strong> rows with errors</div>
      </div>
      <div className="max-h-44 overflow-auto rounded-lg border border-slate-200">
        {shown.map((row) => (
          <div key={row.rowNumber} className="border-b border-slate-100 px-3 py-2 last:border-b-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge tone={row.status === 'error' ? 'red' : row.status === 'ready' ? 'green' : 'amber'}>Row {row.rowNumber}: {row.status}</Badge>
              <span className="font-medium text-slate-900">{row.objectType}</span>
              <span className="text-slate-600">{row.name || 'Unnamed row'}</span>
            </div>
            {[...row.errors, ...row.warnings].map((message) => <p key={message} className="mt-1 text-xs text-slate-500">{message}</p>)}
          </div>
        ))}
        {!preview.rows.length && preview.errors.map((message) => <p key={message} className="px-3 py-2 text-xs text-rose-700">{message}</p>)}
        {note && <p className="px-3 py-2 text-xs text-slate-500">{note}</p>}
      </div>
    </div>
  )
}
