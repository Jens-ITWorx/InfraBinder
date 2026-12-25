import type { EntityCollection } from '../../types/dataContracts'
import { isFullBackup } from '../../lib/dataSafety'
import { restoreArchivedItem, type ArchivedItemSummary } from '../../lib/product'
import type { WorkspaceActionOptions } from './workspaceActionTypes'

export function buildWorkspaceArchiveExportActions({
  state,
  activeWorkspace,
  patchSettings,
  persistWithAudit,
}: WorkspaceActionOptions) {
  const logExportEvent = (summary: string, workspaceId = activeWorkspace.id) => {
    // Reports and previews are exports, but they cannot restore workspace data.
    // Only a backup of the whole store counts as one.
    if (isFullBackup(summary, state.workspaces.length)) patchSettings({ lastBackupAt: new Date().toISOString() })
    persistWithAudit(state, {
      workspaceId,
      entityType: 'Workspace',
      entityId: workspaceId,
      action: 'export',
      summary,
    }, 'Export activity recorded')
  }

  const restoreArchived = (collection: EntityCollection, item: ArchivedItemSummary) => {
    const next = restoreArchivedItem(state, collection, item.id)
    persistWithAudit(next, {
      workspaceId: item.workspaceId,
      entityType: item.type,
      entityId: item.id,
      action: 'restore',
      summary: `${item.type} ${item.title} restored`,
    }, `${item.title} restored`)
  }

  return {
    logExportEvent,
    restoreArchived,
  }
}
