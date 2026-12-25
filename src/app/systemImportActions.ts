import { importModeLabel } from '../features/settings/importMode'
import { applyImportPlan, type ImportPlan } from '../lib/importExport'
import { applyCsvImport, csvImportProfileLabel, csvImportTypeLabel, type CsvImportOptions, type CsvImportProfile, type CsvImportType } from '../lib/csvImport'
import { createPreImportSnapshot, deleteImportSnapshot, restoreImportSnapshotData, type ImportRollbackSnapshot, type SnapshotReason } from '../lib/importSnapshots'
import { appendAuditEvent } from '../lib/lifecycle'
import { forgetSyncBases } from '../lib/syncBase'
import type { LocalFirstData } from '../types/dataContracts'
import type { SystemActionOptions } from './systemActionTypes'

type SystemImportActionOptions = Pick<
  SystemActionOptions,
  'state' | 'appSettings' | 'setTransientStatus' | 'setActiveWorkspaceId' | 'setView' | 'requestConfirm' | 'persistImportSnapshots' | 'persistState'
>

export function buildSystemImportActions({
  state,
  appSettings,
  setTransientStatus,
  setActiveWorkspaceId,
  setView,
  requestConfirm,
  persistImportSnapshots,
  persistState,
}: SystemImportActionOptions) {
  /** A failed rollback copy stops the import: afterwards there would be no way back. */
  const keepRollbackCopy = async (reason: SnapshotReason) => {
    try {
      await persistImportSnapshots((stored) => createPreImportSnapshot(stored, state, reason))
    } catch {
      throw new Error('This browser has no room for a rollback copy, so nothing was imported. Delete older snapshots under Settings, or free up storage, and try again.')
    }
  }

  const store = async (next: LocalFirstData, status: string) => {
    if (!await persistState(next, status)) throw new Error('The import is not stored yet: the browser refused the write. Use Retry in the status bar before you close this page.')
  }

  const importData = async (payload: unknown, plan: ImportPlan) => {
    const result = applyImportPlan(state, payload, plan)
    await keepRollbackCopy(plan.mode)
    await forgetSyncBases(replacedWorkspaceIds(state, result.data, plan))
    await store(result.data, `${importModeLabel(result.report.mode)} complete: ${result.report.importedCount} imported, ${result.report.skippedCount} skipped`)
    const firstWorkspace = result.data.workspaces.find((workspace) => result.report.affectedWorkspaces.includes(workspace.name)) ?? result.data.workspaces[0]
    if (firstWorkspace) setActiveWorkspaceId(firstWorkspace.id)
    return result.report
  }

  const applySyncedWorkspace = async (data: LocalFirstData, workspaceId: string) => {
    await keepRollbackCopy('sync')
    await store(data, 'Synchronized workspace applied')
    setActiveWorkspaceId(workspaceId)
  }

  const importCsvData = (importType: CsvImportType, csv: string, workspaceId: string, profile: CsvImportProfile, options?: CsvImportOptions) => {
    const result = applyCsvImport(state, workspaceId, importType, csv, profile, options)
    // The CSV report is needed at once; without room for a copy the import still goes ahead.
    void keepRollbackCopy('csv').catch(() => undefined)
    void persistState(
      result.data,
      `CSV ${csvImportTypeLabel(result.report.importType)} import complete from ${csvImportProfileLabel(profile)}: ${result.report.importedCount} imported, ${result.report.skippedCount} skipped`,
    )
    setActiveWorkspaceId(workspaceId)
    return result.report
  }

  const restore = async (snapshot: ImportRollbackSnapshot) => {
    const restored = restoreImportSnapshotData([snapshot], snapshot.id)
    const workspace = restored.workspaces[0]
    try {
      await forgetSyncBases([...state.workspaces, ...restored.workspaces].map((item) => item.id))
    } catch {
      setTransientStatus('Import snapshot could not be restored', 'stay')
      return
    }
    void persistState({
      ...restored,
      auditEvents: appendAuditEvent(restored.auditEvents ?? [], {
        workspaceId: workspace?.id ?? 'local-snapshot',
        entityType: 'Workspace',
        entityId: workspace?.id ?? 'local-snapshot',
        action: 'restore',
        summary: 'Pre-import snapshot restored',
      }),
    }, 'Pre-import snapshot restored')
    if (workspace) setActiveWorkspaceId(workspace.id)
    setView('settings')
  }

  const restoreImportSnapshot = (snapshotId: string) => {
    const snapshot = appSettings.importSnapshots.find((item) => item.id === snapshotId)
    if (!snapshot) {
      setTransientStatus('Import snapshot not found')
      return
    }
    requestConfirm({
      title: 'Restore import snapshot?',
      message: 'This replaces current local browser data with the pre-import snapshot. Export a backup first if you need to keep current edits.',
      confirmLabel: 'Restore snapshot',
      cancelLabel: 'Cancel',
      destructive: true,
      cancelStatus: 'Snapshot restore cancelled',
      onConfirm: () => void restore(snapshot),
    })
  }

  const deleteImportSnapshotAction = (snapshotId: string) => {
    requestConfirm({
      title: 'Delete import snapshot?',
      message: 'The snapshot will be removed from this browser. This does not change documentation data.',
      confirmLabel: 'Delete snapshot',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Snapshot deletion cancelled',
      onConfirm: () => {
        void persistImportSnapshots((stored) => deleteImportSnapshot(stored, snapshotId))
          .then(() => setTransientStatus('Import snapshot deleted'), () => setTransientStatus('Import snapshot could not be deleted'))
      },
    })
  }

  return {
    importData,
    applySyncedWorkspace,
    importCsvData,
    restoreImportSnapshot,
    deleteImportSnapshotAction,
  }
}

/** Workspaces whose records now come from a file, so the last synchronized copy says nothing about them. */
function replacedWorkspaceIds(before: LocalFirstData, after: LocalFirstData, plan: ImportPlan) {
  const known = new Set(before.workspaces.map((workspace) => workspace.id))
  const added = after.workspaces.map((workspace) => workspace.id).filter((id) => !known.has(id))
  if (plan.mode === 'replace') return [...known, ...added]
  return plan.mode === 'replace-workspace' && plan.workspaceId ? [...added, plan.workspaceId] : added
}
