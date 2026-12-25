import type { CsvFieldMapping } from '../../lib/csvImport'
import { Badge } from '../../components/panels/StatusBadge'
import type { CsvFieldDefinition } from './settingsCsvImportTypes'

const automatic = '(automatic)'

export function CsvMappingEditor({
  csvSourceHeaders,
  csvFieldDefinitions,
  csvMapping,
  onSuggestCsvMapping,
  onCsvMappingClear,
  onUpdateCsvMapping,
}: {
  csvSourceHeaders: string[]
  csvFieldDefinitions: CsvFieldDefinition[]
  csvMapping: CsvFieldMapping
  onSuggestCsvMapping: () => void
  onCsvMappingClear: () => void
  /** A column, '' to leave the field out, or nothing to find the column by its name. */
  onUpdateCsvMapping: (targetField: string, sourceHeader: string | undefined) => void
}) {
  return (
    <div data-testid="csv-mapping-editor" className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-slate-900">Field mapping</div>
          <div className="text-xs leading-5 text-slate-600">{csvSourceHeaders.length} source headers detected. Fields are found by their usual column names; pick a column to use that one instead. Every column is checked for secret-like text.</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-testid="csv-mapping-suggest" className="rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50" onClick={onSuggestCsvMapping}>Suggest mapping</button>
          <button type="button" className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50" onClick={onCsvMappingClear}>Clear</button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {csvSourceHeaders.slice(0, 12).map((header) => <Badge key={header}>{header}</Badge>)}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {csvFieldDefinitions.map((field) => (
          <label key={field.key} className="block rounded-lg border border-slate-200 bg-slate-50 p-2">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{field.label}{field.required ? ' *' : ''}</span>
            <select
              data-testid={`csv-map-${field.key}`}
              className="input"
              value={csvMapping[field.key] ?? automatic}
              onChange={(event) => onUpdateCsvMapping(field.key, event.target.value === automatic ? undefined : event.target.value)}
            >
              <option value={automatic}>Find automatically</option>
              <option value="">Do not import</option>
              {csvSourceHeaders.map((header) => <option key={header} value={header}>{header}</option>)}
            </select>
          </label>
        ))}
      </div>
    </div>
  )
}
