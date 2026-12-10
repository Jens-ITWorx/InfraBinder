import { useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import {
  exportWorkspaceData,
  type ImportPlan,
  type ImportReport,
} from '../../lib/importExport'
import {
  buildCsvImportPreview,
  csvImportTypeForProfile,
  getCsvImportFieldDefinitions,
  getImportSourceHeaders,
  type CsvFieldMapping,
  type CsvImportOptions,
  type CsvImportProfile,
  type CsvImportReport,
  type CsvImportType,
} from '../../lib/csvImport'
import { filterAuditEventsForWorkspace } from '../../lib/lifecycle'
import { safeFilename } from '../../lib/browserFiles'
import {
  buildCsvImportWorkflowActions,
  buildJsonExportWorkflowActions,
  buildJsonImportWorkflowActions,
} from './importExportWorkflowActions'
import type { ImportExportMobileSection, PendingJsonImport } from './settingsImportExportTypes'

export function useImportExportWorkflow({
  workspace,
  data,
  onImport,
  onImportCsv,
  onExport,
  onOpenPackBuilder,
}: {
  workspace: Workspace
  data: LocalFirstData
  onImport: (payload: unknown, plan: ImportPlan) => ImportReport
  onImportCsv: (importType: CsvImportType, csv: string, workspaceId: string, profile: CsvImportProfile, options?: CsvImportOptions) => CsvImportReport
  onExport: (summary: string, workspaceId?: string) => void
  onOpenPackBuilder: () => void
}) {
  const [exportStatus, setExportStatus] = useState('')
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')
  const [csvProfile, setCsvProfile] = useState<CsvImportProfile>('generic')
  const [csvImportType, setCsvImportType] = useState<CsvImportType>('assets')
  const [csvText, setCsvText] = useState('')
  const [csvMapping, setCsvMapping] = useState<CsvFieldMapping>({})
  const [csvResult, setCsvResult] = useState('')
  const [pendingImport, setPendingImport] = useState<PendingJsonImport | null>(null)
  const [showRawExport, setShowRawExport] = useState(false)
  const [mobileSection, setMobileSection] = useState<ImportExportMobileSection>('export')
  const workspaceBackup = exportWorkspaceData(data, workspace.id)
  const exportData = JSON.stringify(workspaceBackup, null, 2)
  const exportFilename = `${safeFilename(workspace.name)}-workspace-export.json`
  const effectiveCsvImportType = csvImportTypeForProfile(csvProfile, csvImportType)
  const csvSourceHeaders = csvText.trim() ? getImportSourceHeaders(csvText) : []
  const csvFieldDefinitions = getCsvImportFieldDefinitions(effectiveCsvImportType)
  const csvImportOptions = Object.values(csvMapping).some(Boolean) ? { mapping: csvMapping } : undefined
  const csvPreview = csvText.trim() ? buildCsvImportPreview(data, workspace.id, effectiveCsvImportType, csvText, csvProfile, csvImportOptions) : null
  const activityEvents = filterAuditEventsForWorkspace(data.auditEvents ?? [], workspace.id)
    .filter((event) => event.action === 'export' || event.action === 'import' || event.action === 'reset')
    .slice(0, 5)

  const showExportStatus = (message: string, timeoutMs = 1800) => {
    setExportStatus(message)
    window.setTimeout(() => setExportStatus(''), timeoutMs)
  }
  const jsonExportActions = buildJsonExportWorkflowActions({
    workspace,
    data,
    exportData,
    exportFilename,
    onExport,
    onOpenPackBuilder,
    showExportStatus,
  })
  const jsonImportActions = buildJsonImportWorkflowActions({
    data,
    importText,
    pendingImport,
    onImport,
    setImportError,
    setImportText,
    setPendingImport,
    showExportStatus,
  })
  const csvImportActions = buildCsvImportWorkflowActions({
    workspace,
    csvText,
    csvProfile,
    csvPreviewImportableRows: csvPreview?.importableRows,
    csvSourceHeaders,
    effectiveCsvImportType,
    csvImportOptions,
    onImportCsv,
    setCsvMapping,
    setCsvResult,
    setCsvText,
  })

  return {
    actions: {
      ...csvImportActions,
      ...jsonExportActions,
      ...jsonImportActions,
      setCsvImportType: (importType: CsvImportType) => {
        setCsvImportType(importType)
        setCsvMapping({})
      },
      setCsvMapping,
      setCsvProfile: (profile: CsvImportProfile) => {
        setCsvProfile(profile)
        setCsvMapping({})
      },
      setCsvText: (value: string) => {
        setCsvText(value)
        setCsvMapping({})
      },
      setImportText,
      setMobileSection,
      setPendingImport,
      toggleRawExport: () => setShowRawExport((open) => !open),
    },
    state: {
      activityEvents,
      csvFieldDefinitions,
      csvImportType,
      csvMapping,
      csvPreview,
      csvProfile,
      csvResult,
      csvSourceHeaders,
      csvText,
      effectiveCsvImportType,
      exportData,
      exportStatus,
      importError,
      importText,
      mobileSection,
      pendingImport,
      showRawExport,
      workspaceBackup,
    },
  }
}
