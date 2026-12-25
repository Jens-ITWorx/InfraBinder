import { Database } from 'lucide-react'
import type { Workspace } from '../../types'
import {
  csvImportProfileLabel,
  csvImportTypeLabel,
  type CsvFieldMapping,
  type CsvImportPreview,
  type CsvImportProfile,
  type CsvImportType,
} from '../../lib/csvImport'
import { csvImportPlaceholder } from './settingsImportExportHelpers'
import type { ImportExportMobileSection } from './settingsImportExportTypes'
import { CsvMappingEditor } from './SettingsCsvMappingEditor'
import { CsvPreviewSummary } from './SettingsCsvPreviewSummary'
import type { CsvFieldDefinition } from './settingsCsvImportTypes'
import { allowSameFileAgain } from '../../lib/browserFiles'

export function CsvImportPanel({
  workspace,
  mobileSection,
  csvProfile,
  effectiveCsvImportType,
  csvText,
  csvMapping,
  csvSourceHeaders,
  csvFieldDefinitions,
  csvPreview,
  csvResult,
  onCsvProfileChange,
  onCsvImportTypeChange,
  onCsvTextChange,
  onCsvMappingClear,
  onLoadCsvFile,
  onSuggestCsvMapping,
  onUpdateCsvMapping,
  onApplyCsv,
}: {
  workspace: Workspace
  mobileSection: ImportExportMobileSection
  csvProfile: CsvImportProfile
  effectiveCsvImportType: CsvImportType
  csvText: string
  csvMapping: CsvFieldMapping
  csvSourceHeaders: string[]
  csvFieldDefinitions: CsvFieldDefinition[]
  csvPreview: CsvImportPreview | null
  csvResult: string
  onCsvProfileChange: (profile: CsvImportProfile) => void
  onCsvImportTypeChange: (importType: CsvImportType) => void
  onCsvTextChange: (value: string) => void
  onCsvMappingClear: () => void
  onLoadCsvFile: (file: File | undefined) => void
  onSuggestCsvMapping: () => void
  onUpdateCsvMapping: (targetField: string, sourceHeader: string | undefined) => void
  onApplyCsv: () => void
}) {
  return (
    <div className={`mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4 ${mobileSection === 'import' ? 'block' : 'hidden'} md:block`}>
      <div className="text-sm font-semibold text-slate-900">Import CSV rows</div>
      <p className="mt-1 text-xs leading-5 text-slate-600">Import-first workflow for CSV or simple JSON exports. New valid rows are added to {workspace.name}; duplicates and invalid rows are skipped.</p>
      <select data-testid="csv-import-profile" className="input mt-3" value={csvProfile} onChange={(event) => onCsvProfileChange(event.target.value as CsvImportProfile)}>
        <option value="generic">Generic mapped CSV</option>
        <option value="snipe_it_assets">Snipe-IT assets CSV</option>
        <option value="entra_users">Microsoft Entra users CSV</option>
        <option value="intune_devices">Microsoft Intune devices CSV</option>
        <option value="netbox_sites">NetBox sites CSV</option>
        <option value="netbox_devices">NetBox devices CSV</option>
        <option value="unraid_containers">Unraid containers CSV</option>
        <option value="portainer_containers">Portainer containers CSV</option>
        <option value="nginx_proxy_hosts">Nginx Proxy Manager hosts CSV</option>
        <option value="authentik_applications">Authentik applications CSV</option>
        <option value="uptime_kuma_monitors">Uptime Kuma monitors CSV</option>
      </select>
      <select data-testid="csv-import-type" className="input mt-3" value={effectiveCsvImportType} disabled={csvProfile !== 'generic'} onChange={(event) => onCsvImportTypeChange(event.target.value as CsvImportType)}>
        <option value="assets">Assets</option>
        <option value="users">Users</option>
        <option value="sites">Sites</option>
        <option value="locations">Locations</option>
        <option value="services">Services</option>
        <option value="vendors">Vendors</option>
      </select>
      <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs leading-5 text-indigo-900">
        <div className="font-semibold">Mapping guide</div>
        <div>{csvImportProfileLabel(csvProfile)} maps into {csvImportTypeLabel(effectiveCsvImportType)} for {workspace.name} only.</div>
        <div>Use the mapping editor when source exports have unusual headers. Preview still validates duplicates, secrets and workspace scope before import.</div>
      </div>
      <input aria-label="Select CSV or JSON source file" data-testid="csv-import-file-input" className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white" type="file" onClick={allowSameFileAgain} accept=".csv,.json,text/csv,application/json,text/plain" onChange={(event) => onLoadCsvFile(event.target.files?.[0])} />
      <textarea aria-label="CSV import content" data-testid="csv-import-textarea" className="input mt-3 min-h-28 font-mono text-xs" value={csvText} onChange={(event) => onCsvTextChange(event.target.value)} placeholder={csvImportPlaceholder(csvProfile, effectiveCsvImportType)} />
      {csvSourceHeaders.length > 0 && (
        <CsvMappingEditor
          csvSourceHeaders={csvSourceHeaders}
          csvFieldDefinitions={csvFieldDefinitions}
          csvMapping={csvMapping}
          onSuggestCsvMapping={onSuggestCsvMapping}
          onCsvMappingClear={onCsvMappingClear}
          onUpdateCsvMapping={onUpdateCsvMapping}
        />
      )}
      {csvPreview && <CsvPreviewSummary csvPreview={csvPreview} />}
      <button data-testid="csv-import-apply" className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40" disabled={!csvPreview?.importableRows} onClick={onApplyCsv}><Database size={15} /> Import validated CSV rows</button>
      {csvResult && <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">{csvResult}</div>}
    </div>
  )
}
