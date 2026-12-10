import type { EntityCollection } from '../../types/dataContracts'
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
    // Only mark recovery-capable JSON/encrypted backups as a successful backup.
    if (isPortableBackupSummary(summary)) patchSettings({ lastBackupAt: new Date().toISOString() })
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

export function isPortableBackupSummary(summary: string) {
  return /(?:workspace json export|all-workspaces json export|encrypted all-workspaces backup|json backup)/i.test(summary)
}
