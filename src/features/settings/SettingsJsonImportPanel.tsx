import { Database } from 'lucide-react'
import { SettingsSection } from './SettingsPrimitives'
import { allowSameFileAgain } from '../../lib/browserFiles'

export function SettingsJsonImportPanel({
  importText,
  importError,
  onImportTextChange,
  onLoadImportFile,
  onPrepareImport,
}: {
  importText: string
  importError: string
  onImportTextChange: (value: string) => void
  onLoadImportFile: (file: File | undefined) => void
  onPrepareImport: () => void
}) {
  return (
    <SettingsSection title="Import / Export" description="Import accepts InfraBinder JSON backups and shows preview, merge and replace choices before changing local data.">
      <input data-testid="settings-import-json-file" className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white" type="file" onClick={allowSameFileAgain} accept="application/json,.json" onChange={(event) => onLoadImportFile(event.target.files?.[0])} />
      <textarea data-testid="settings-import-json-textarea" className="input mt-3 min-h-32 font-mono text-xs" value={importText} onChange={(event) => onImportTextChange(event.target.value)} placeholder="{ &quot;meta&quot;: { &quot;app&quot;: &quot;InfraBinder&quot; }, &quot;data&quot;: ... }" />
      <button data-testid="settings-import-json" className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40" disabled={!importText.trim()} onClick={onPrepareImport}><Database size={15} /> Preview JSON import</button>
      {importError && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{importError}</div>}
    </SettingsSection>
  )
}
