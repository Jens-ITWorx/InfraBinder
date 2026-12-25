import type { CsvImportPreview } from '../../lib/csvImport'
import { previewRows } from '../../lib/csvPreview'

export function CsvPreviewSummary({ csvPreview }: { csvPreview: CsvImportPreview }) {
  const { shown, note } = previewRows(csvPreview.rows)
  return (
    <div data-testid="csv-import-preview" className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
      <div className="font-semibold text-slate-900">Preview: {csvPreview.importableRows} importable, {csvPreview.skippedRows} skipped, {csvPreview.errorRows} errors</div>
      <div className="mt-2 grid gap-2">
        {shown.map((row) => (
          <div key={`${row.rowNumber}-${row.label}`} className="rounded border border-slate-100 bg-slate-50 px-2 py-1">
            <span className="font-medium">Row {row.rowNumber}: {row.label}</span>
            <span className="ml-2 uppercase text-slate-500">{row.status}</span>
            {[...row.errors, ...row.warnings].map((message) => <div key={message} className="text-slate-500">{message}</div>)}
          </div>
        ))}
        {!csvPreview.rows.length && csvPreview.warnings.map((message) => <div key={message} className="text-rose-700">{message}</div>)}
        {note && <div className="text-slate-500">{note}</div>}
      </div>
    </div>
  )
}
