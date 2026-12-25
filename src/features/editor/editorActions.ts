import type { ViewId } from '../../types/appContracts'
import type { ConfirmActionKind, ConfirmEntityType } from '../../lib/confirmActions'
import type { AuditEventInput } from '../../lib/lifecycle'
import { applyNetworkCsvImport } from '../../lib/networkCsvImport'
import type { NetworkCsvImportType } from '../../lib/networkTypes'
import type { LocalFirstData } from '../../types/dataContracts'
import type { CaptureConversionState } from '../../types/captureContracts'
import type { EditorState } from '../../types/editorContracts'
import { buildEditorArchiveActions } from './editorArchiveActions'
import { buildEditorRouteActions } from './editorRouteActions'
import { buildEditorSaveActions } from './editorSaveActions'

type EditorActionOptions = {
  state: LocalFirstData
  activeWorkspaceId: string
  editor: EditorState | null
  captureConversion: CaptureConversionState | null
  persistState: (next: LocalFirstData, status?: string) => Promise<boolean>
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  persistWithAudits: (next: LocalFirstData, events: AuditEventInput[], status?: string) => void
  requestEntityConfirm: (
    action: ConfirmActionKind,
    entityType: ConfirmEntityType,
    name: string,
    onConfirm: () => void,
    cancelStatus: string,
  ) => void
  setActiveWorkspaceId: (workspaceId: string) => void
  setCaptureConversion: (conversion: CaptureConversionState | null) => void
  setEditor: (editor: EditorState | null) => void
  setTransientStatus: (message: string, duration?: number) => void
  setView: (view: ViewId) => void
}

export function buildEditorActions({
  state,
  activeWorkspaceId,
  editor,
  captureConversion,
  persistState,
  persistWithAudit,
  persistWithAudits,
  requestEntityConfirm,
  setActiveWorkspaceId,
  setCaptureConversion,
  setEditor,
  setTransientStatus,
  setView,
}: EditorActionOptions) {
  const saveActions = buildEditorSaveActions({
    state,
    editor,
    captureConversion,
    persistWithAudit,
    persistWithAudits,
    setActiveWorkspaceId,
    setCaptureConversion,
    setEditor,
    setTransientStatus,
  })

  const archiveActions = buildEditorArchiveActions({
    state,
    activeWorkspaceId,
    persistState,
    persistWithAudit,
    requestEntityConfirm,
    setActiveWorkspaceId,
    setView,
  })

  const routeActions = buildEditorRouteActions({ setEditor })

  const closeEditor = () => {
    setCaptureConversion(null)
    setEditor(null)
  }

  const importNetworkCsv = (importType: NetworkCsvImportType, csv: string) => {
    const result = applyNetworkCsvImport(state, activeWorkspaceId, importType, csv)
    persistWithAudit(result.data, {
      workspaceId: activeWorkspaceId,
      entityType: 'NetworkImport',
      entityId: `network-csv-${importType}`,
      action: 'import',
      summary: `Network CSV import completed: ${result.report.importedCount} imported, ${result.report.skippedCount} skipped`,
    }, `Network CSV import completed: ${result.report.importedCount} imported, ${result.report.skippedCount} skipped, ${result.report.warningCount} warnings`)
    return result.report
  }

  return {
    ...saveActions,
    ...archiveActions,
    ...routeActions,
    closeEditor,
    importNetworkCsv,
  }
}
