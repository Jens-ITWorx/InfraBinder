import type { Workspace } from '../../types'
import { buildNetworkCsvImportPreview } from '../../lib/networkCsvImport'
import type { NetworkCsvImportType } from '../../lib/networkTypes'
import { Badge } from '../../components/panels/StatusBadge'
import { NetworkCsvDataEditor, NetworkCsvImportControls } from './NetworkCsvImportSections'

export function NetworkCsvImportPanel({
  workspace,
  importType,
  csvText,
  preview,
  result,
  onTypeChange,
  onCsvTextChange,
  onImport,
}: {
  workspace: Workspace
  importType: NetworkCsvImportType
  csvText: string
  preview: ReturnType<typeof buildNetworkCsvImportPreview> | null
  result: string
  onTypeChange: (type: NetworkCsvImportType) => void
  onCsvTextChange: (text: string) => void
  onImport: () => void
}) {
  return (
    <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm" id="network-csv-import" tabIndex={-1} aria-label="Network CSV import" role="region" data-testid="network-csv-import">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Network CSV import</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Dry-run import for {workspace.name}. Rows are added only to the active workspace. Records that already exist and rows with errors are skipped; conflicts become warnings.
          </p>
        </div>
        <Badge tone="blue">Scope: {workspace.name} only</Badge>
      </div>

      <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
        <NetworkCsvImportControls importType={importType} preview={preview} result={result} onTypeChange={onTypeChange} onCsvTextChange={onCsvTextChange} onImport={onImport} />
        <NetworkCsvDataEditor importType={importType} csvText={csvText} preview={preview} onCsvTextChange={onCsvTextChange} />
      </div>
    </div>
  )
}
