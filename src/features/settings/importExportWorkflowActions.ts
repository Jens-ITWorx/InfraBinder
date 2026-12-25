import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { buildCsvTemplatePack, buildWorkspaceCsvExportPack } from '../../lib/csvIntegrationPacks'
import { buildImportPreview, exportAllData, type ImportPlan, type ImportReport } from '../../lib/importExport'
import {
  buildCsvMappingSuggestions,
  csvImportProfileLabel,
  csvImportTypeLabel,
  type CsvFieldMapping,
  type CsvImportOptions,
  type CsvImportProfile,
  type CsvImportReport,
  type CsvImportType,
} from '../../lib/csvImport'
import { importModeLabel } from './importMode'
import { downloadCsvPack } from './settingsImportExportHelpers'
import type { PendingJsonImport } from './settingsImportExportTypes'
import type { ShowText } from '../../lib/transientText'

type StatusHandler = (message: string, timeoutMs?: number) => void

function readTextFile(file: File | undefined, onLoad: (text: string) => void, onError: () => void) {
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => onLoad(String(reader.result ?? ''))
  reader.onerror = onError
  reader.readAsText(file)
}

export function buildJsonExportWorkflowActions({
  workspace,
  data,
  exportData,
  exportFilename,
  onExport,
  onOpenPackBuilder,
  showExportStatus,
}: {
  workspace: Workspace
  data: LocalFirstData
  exportData: string
  exportFilename: string
  onExport: (summary: string, workspaceId?: string) => void
  onOpenPackBuilder: () => void
  showExportStatus: StatusHandler
}) {
  const downloadWorkspaceJson = () => {
    downloadTextFile(exportFilename, exportData, 'application/json;charset=utf-8')
    onExport(`Workspace JSON export generated: ${exportFilename}`, workspace.id)
    showExportStatus('Workspace JSON downloaded')
  }

  const downloadAllJson = () => {
    downloadTextFile('infrabinder-backup.json', JSON.stringify(exportAllData(data), null, 2), 'application/json;charset=utf-8')
    onExport('All-workspaces JSON export generated', workspace.id)
    showExportStatus('All-workspaces JSON downloaded')
  }

  const downloadCsvTemplatePack = () => {
    downloadCsvPack('infrabinder-csv-templates.zip', buildCsvTemplatePack())
    onExport('CSV integration template pack generated', workspace.id)
    showExportStatus('CSV template pack downloaded')
  }

  const downloadWorkspaceCsvPack = () => {
    const filename = `${safeFilename(workspace.name)}-csv-integration-pack.zip`
    downloadCsvPack(filename, buildWorkspaceCsvExportPack(data, workspace.id))
    onExport(`Workspace CSV integration pack generated: ${filename}`, workspace.id)
    showExportStatus('Workspace CSV pack downloaded')
  }

  const copyWorkspaceJson = () => {
    if (!navigator.clipboard?.writeText) {
      showExportStatus('Clipboard unavailable; use Download workspace JSON', 2200)
      return
    }
    void navigator.clipboard.writeText(exportData).then(() => {
      onExport('Workspace JSON copied to clipboard', workspace.id)
      showExportStatus('Workspace JSON copied')
    }).catch(() => {
      showExportStatus('Clipboard blocked; use Download workspace JSON', 2200)
    })
  }

  const openPackBuilder = () => {
    showExportStatus('Opening Documentation Pack Builder')
    onOpenPackBuilder()
  }

  return {
    copyWorkspaceJson,
    downloadAllJson,
    downloadCsvTemplatePack,
    downloadWorkspaceCsvPack,
    downloadWorkspaceJson,
    openPackBuilder,
  }
}

export function buildJsonImportWorkflowActions({
  data,
  importText,
  pendingImport,
  onImport,
  setImportError,
  setImportText,
  setPendingImport,
  showExportStatus,
}: {
  data: LocalFirstData
  importText: string
  pendingImport: PendingJsonImport | null
  onImport: (payload: unknown, plan: ImportPlan) => Promise<ImportReport>
  setImportError: (error: string) => void
  setImportText: (text: string) => void
  setPendingImport: (pendingImport: PendingJsonImport | null) => void
  showExportStatus: StatusHandler
}) {
  const previewImport = () => {
    try {
      const parsed = JSON.parse(importText)
      const preview = buildImportPreview(parsed, data)
      setPendingImport({ payload: parsed, preview, mode: preview.scope === 'workspace' ? 'merge-new' : 'single-workspace', workspaceId: preview.workspaces[0]?.id })
      setImportError('')
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Import failed')
    }
  }

  const confirmImport = async () => {
    if (!pendingImport) return
    let report: ImportReport
    try {
      report = await onImport(pendingImport.payload, { mode: pendingImport.mode, workspaceId: pendingImport.workspaceId })
    } catch (error) {
      setPendingImport({ ...pendingImport, error: error instanceof Error ? error.message : 'Import failed' })
      return
    }
    setPendingImport({ ...pendingImport, report, error: undefined })
    setImportText('')
    setImportError('')
    showExportStatus(`${importModeLabel(report.mode)} complete: ${report.importedCount} imported, ${report.skippedCount} skipped`)
  }

  const loadImportFile = (file: File | undefined) => {
    readTextFile(file, setImportText, () => setImportError('Could not read selected file'))
  }

  return {
    confirmImport,
    loadImportFile,
    previewImport,
  }
}

export function buildCsvImportWorkflowActions({
  workspace,
  csvText,
  csvProfile,
  csvPreviewImportableRows,
  csvSourceHeaders,
  effectiveCsvImportType,
  csvImportOptions,
  onImportCsv,
  setCsvMapping,
  showCsvResult,
  setCsvText,
}: {
  workspace: Workspace
  csvText: string
  csvProfile: CsvImportProfile
  csvPreviewImportableRows: number | undefined
  csvSourceHeaders: string[]
  effectiveCsvImportType: CsvImportType
  csvImportOptions: CsvImportOptions | undefined
  onImportCsv: (importType: CsvImportType, csv: string, workspaceId: string, profile: CsvImportProfile, options?: CsvImportOptions) => CsvImportReport
  setCsvMapping: (mapping: CsvFieldMapping | ((current: CsvFieldMapping) => CsvFieldMapping)) => void
  showCsvResult: ShowText
  setCsvText: (text: string) => void
}) {
  const loadCsvFile = (file: File | undefined) => {
    readTextFile(file, (text) => {
      setCsvText(text)
      setCsvMapping({})
    }, () => showCsvResult('Could not read selected CSV file', 'stay'))
  }

  const applyCsv = () => {
    if (!csvPreviewImportableRows) return
    const report = onImportCsv(effectiveCsvImportType, csvText, workspace.id, csvProfile, csvImportOptions)
    showCsvResult(`CSV ${csvImportTypeLabel(report.importType)} import complete from ${csvImportProfileLabel(csvProfile)}: ${report.importedCount} imported, ${report.skippedCount} skipped, ${report.errorCount} errors`, 2600)
    setCsvText('')
  }

  const suggestCsvMapping = () => {
    setCsvMapping(buildCsvMappingSuggestions(csvSourceHeaders, effectiveCsvImportType))
    showCsvResult('Mapping suggestions applied')
  }

  const updateCsvMapping = (targetField: string, sourceHeader: string | undefined) => {
    setCsvMapping((current) => {
      const { [targetField]: _previous, ...rest } = current
      return sourceHeader === undefined ? rest : { ...rest, [targetField]: sourceHeader }
    })
  }

  return {
    applyCsv,
    loadCsvFile,
    suggestCsvMapping,
    updateCsvMapping,
  }
}
