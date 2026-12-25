import { Upload } from 'lucide-react'
import { buildNetworkCsvImportPreview } from '../../lib/networkCsvImport'
import type { NetworkCsvImportType } from '../../lib/networkTypes'
import { csvExample } from './NetworkCsvImportExamples'
import { NetworkCsvPreview } from './NetworkCsvImportPreview'
import { allowSameFileAgain } from '../../lib/browserFiles'

const importTypes: [NetworkCsvImportType, string][] = [
  ['vlans', 'VLANs'],
  ['subnets', 'Subnets'],
  ['ip_records', 'IP records'],
  ['switch_ports', 'Switch ports'],
  ['patch_ports', 'Patch panel ports'],
  ['access_points', 'Access points'],
  ['ssids', 'SSIDs'],
]

export function NetworkCsvImportControls({
  importType,
  preview,
  result,
  onTypeChange,
  onCsvTextChange,
  onImport,
}: {
  importType: NetworkCsvImportType
  preview: ReturnType<typeof buildNetworkCsvImportPreview> | null
  result: string
  onTypeChange: (type: NetworkCsvImportType) => void
  onCsvTextChange: (text: string) => void
  onImport: () => void
}) {
  const loadFile = async (file: File | undefined) => {
    if (!file) return
    onCsvTextChange(await file.text())
  }

  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
        Import type
        <select
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm normal-case tracking-normal text-slate-800"
          value={importType}
          onChange={(event) => onTypeChange(event.target.value as NetworkCsvImportType)}
          data-testid="network-csv-import-type"
        >
          {importTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        <Upload size={15} />
        Load CSV file
        <input
          data-testid="network-csv-file-input"
          type="file" onClick={allowSameFileAgain}
          accept=".csv,text/csv,text/plain"
          className="sr-only"
          onChange={(event) => void loadFile(event.target.files?.[0])}
        />
      </label>
      <button
        type="button"
        data-testid="network-csv-import-apply"
        className="w-full rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        disabled={!preview?.importableRows}
        onClick={onImport}
      >
        Import validated rows
      </button>
      {result ? <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs font-medium text-green-800">{result}</div> : null}
    </div>
  )
}

export function NetworkCsvDataEditor({
  importType,
  csvText,
  preview,
  onCsvTextChange,
}: {
  importType: NetworkCsvImportType
  csvText: string
  preview: ReturnType<typeof buildNetworkCsvImportPreview> | null
  onCsvTextChange: (text: string) => void
}) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">CSV data</span>
        <textarea
          data-testid="network-csv-textarea"
          value={csvText}
          onChange={(event) => onCsvTextChange(event.target.value)}
          placeholder={csvExample(importType)}
          className="min-h-32 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-indigo-400"
        />
      </label>
      {preview ? <NetworkCsvPreview preview={preview} /> : <p className="text-xs text-slate-500">Paste CSV or load a file to preview validation, conflicts and importable rows before saving anything.</p>}
    </div>
  )
}
