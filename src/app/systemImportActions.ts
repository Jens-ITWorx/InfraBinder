import { importModeLabel } from '../features/settings/importMode'
import { applyImportPlan, type ImportPlan } from '../lib/importExport'
import { applyCsvImport, csvImportProfileLabel, csvImportTypeLabel, type CsvImportOptions, type CsvImportProfile, type CsvImportType } from '../lib/csvImport'
import { createPreImportSnapshot, deleteImportSnapshot, restoreImportSnapshotData } from '../lib/importSnapshots'
import { appendAuditEvent } from '../lib/lifecycle'
import type { SystemActionOptions } from './systemActionTypes'

type SystemImportActionOptions = Pick<
  SystemActionOptions,
  'state' | 'appSettings' | 'setSaveStatus' | 'setActiveWorkspaceId' | 'setView' | 'requestConfirm' | 'persistSettings' | 'persistState'
>

export function buildSystemImportActions({
  state,
  appSettings,
  setSaveStatus,
  setActiveWorkspaceId,
  setView,
  requestConfirm,
  persistSettings,
  persistState,
}: SystemImportActionOptions) {
  const importData = (payload: unknown, plan: ImportPlan) => {
    const now = new Date().toISOString()
    persistSettings({
      ...appSettings,
      importSnapshots: createPreImportSnapshot(appSettings.importSnapshots, state, plan.mode, now),
    })
    const result = applyImportPlan(state, payload, plan)
    persistState(result.data, `${importModeLabel(result.report.mode)} complete: ${result.report.importedCount} imported, ${result.report.skippedCount} skipped`)
    const firstWorkspace = result.data.workspaces.find((workspace) => result.report.affectedWorkspaces.includes(workspace.name)) ?? result.data.workspaces[0]
    if (firstWorkspace) setActiveWorkspaceId(firstWorkspace.id)
    return result.report
  }

  const importCsvData = (importType: CsvImportType, csv: string, workspaceId: string, profile: CsvImportProfile, options?: CsvImportOptions) => {
    const result = applyCsvImport(state, workspaceId, importType, csv, profile, options)
    persistState(
      result.data,
      `CSV ${csvImportTypeLabel(result.report.importType)} import complete from ${csvImportProfileLabel(profile)}: ${result.report.importedCount} imported, ${result.report.skippedCount} skipped`,
    )
    setActiveWorkspaceId(workspaceId)
    return result.report
  }

  const restoreImportSnapshot = (snapshotId: string) => {
    const snapshot = appSettings.importSnapshots.find((item) => item.id === snapshotId)
    if (!snapshot) {
      setSaveStatus('Import snapshot not found')
      window.setTimeout(() => setSaveStatus(''), 1800)
      return
    }
    requestConfirm({
      title: 'Restore import snapshot?',
      message: 'This replaces current local browser data with the pre-import snapshot. Export a backup first if you need to keep current edits.',
      confirmLabel: 'Restore snapshot',
      cancelLabel: 'Cancel',
      destructive: true,
      cancelStatus: 'Snapshot restore cancelled',
      onConfirm: () => {
        const restored = restoreImportSnapshotData(appSettings.importSnapshots, snapshotId)
        const workspace = restored.workspaces[0]
        const next = {
          ...restored,
          auditEvents: appendAuditEvent(restored.auditEvents ?? [], {
            workspaceId: workspace?.id ?? 'local-snapshot',
            entityType: 'Workspace',
            entityId: workspace?.id ?? 'local-snapshot',
            action: 'restore',
            summary: 'Pre-import snapshot restored',
          }),
        }
        persistState(next, 'Pre-import snapshot restored')
        if (workspace) setActiveWorkspaceId(workspace.id)
        setView('settings')
      },
    })
  }

  const deleteImportSnapshotAction = (snapshotId: string) => {
    requestConfirm({
      title: 'Delete import snapshot?',
      message: 'The snapshot will be removed from local browser settings. This does not change documentation data.',
      confirmLabel: 'Delete snapshot',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Snapshot deletion cancelled',
      onConfirm: () => {
        persistSettings({
          ...appSettings,
          importSnapshots: deleteImportSnapshot(appSettings.importSnapshots, snapshotId),
        })
        setSaveStatus('Import snapshot deleted')
        window.setTimeout(() => setSaveStatus(''), 1800)
      },
    })
  }

  return {
    importData,
    importCsvData,
    restoreImportSnapshot,
    deleteImportSnapshotAction,
  }
}
