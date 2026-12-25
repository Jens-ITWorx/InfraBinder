import { Database } from 'lucide-react'
import type { ImportExportMobileSection } from './settingsImportExportTypes'
import { allowSameFileAgain } from '../../lib/browserFiles'

export function JsonImportPanel({
  mobileSection,
  importText,
  importError,
  onImportTextChange,
  onLoadImportFile,
  onPreviewImport,
}: {
  mobileSection: ImportExportMobileSection
  importText: string
  importError: string
  onImportTextChange: (value: string) => void
  onLoadImportFile: (file: File | undefined) => void
  onPreviewImport: () => void
}) {
  return (
    <div className={`mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4 ${mobileSection === 'import' ? 'block' : 'hidden'} md:block`}>
      <div className="text-sm font-semibold text-slate-900">Import JSON backup</div>
      <p className="mt-1 text-xs leading-5 text-slate-600">Paste or select an InfraBinder v2 JSON backup. Preview detects conflicts before merge, single-workspace import or replace.</p>
      <input aria-label="Select JSON backup file" className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white" type="file" onClick={allowSameFileAgain} accept="application/json,.json" onChange={(event) => onLoadImportFile(event.target.files?.[0])} />
      <textarea aria-label="JSON backup content" data-testid="import-export-json-textarea" className="input mt-3 min-h-32 font-mono text-xs" value={importText} onChange={(event) => onImportTextChange(event.target.value)} placeholder="{ &quot;meta&quot;: { &quot;app&quot;: &quot;InfraBinder&quot; }, &quot;data&quot;: ... }" />
      <button data-testid="import-export-preview-json" className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40" disabled={!importText.trim()} onClick={onPreviewImport}><Database size={15} /> Preview JSON import</button>
      {importError && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{importError}</div>}
    </div>
  )
}
