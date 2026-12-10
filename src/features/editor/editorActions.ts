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
  captureConversion: CaptureConversionState | null
  persistState: (next: LocalFirstData, status?: string) => void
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
  setView: (view: ViewId) => void
}

export function buildEditorActions({
  state,
  activeWorkspaceId,
  captureConversion,
  persistState,
  persistWithAudit,
  persistWithAudits,
  requestEntityConfirm,
  setActiveWorkspaceId,
  setCaptureConversion,
  setEditor,
  setView,
}: EditorActionOptions) {
  const saveActions = buildEditorSaveActions({
    state,
    captureConversion,
    persistWithAudit,
    persistWithAudits,
    setActiveWorkspaceId,
    setCaptureConversion,
    setEditor,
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
    importNetworkCsv,
  }
}
