import type { SavedView } from '../../types'
import {
  archiveSavedView,
  createSavedView,
  createTag,
} from '../../lib/tags'
import type { WorkspaceActionOptions } from './workspaceActionTypes'

export function buildWorkspaceTagViewActions({
  state,
  activeWorkspace,
  persistWithAudit,
  requestConfirm,
  setTransientStatus,
}: WorkspaceActionOptions) {
  const createWorkspaceTag = (name: string) => {
    const result = createTag(state, activeWorkspace.id, name)
    if (!result.created) {
      setTransientStatus(`Tag "${result.tag.name}" already exists`)
      return
    }
    persistWithAudit(result.data, {
      workspaceId: activeWorkspace.id,
      entityType: 'Tag',
      entityId: result.tag.id,
      action: 'create',
      summary: `Tag ${result.tag.name} created`,
    }, `Tag "${result.tag.name}" created`)
  }

  const saveWorkspaceSearchView = (name: string, filters: SavedView['filters']) => {
    const trimmed = name.trim()
    if (!trimmed) {
      setTransientStatus('Saved view name is required')
      return
    }
    const result = createSavedView(state, {
      workspaceId: activeWorkspace.id,
      name: trimmed,
      description: 'Saved workspace search and filter combination.',
      filters,
      sort: 'relevance',
    })
    persistWithAudit(result.data, {
      workspaceId: activeWorkspace.id,
      entityType: 'SavedView',
      entityId: result.savedView.id,
      action: 'create',
      summary: `Saved view ${result.savedView.name} created`,
    }, `Saved view "${result.savedView.name}" created`)
  }

  const archiveWorkspaceSearchView = (viewRecord: SavedView) => {
    requestConfirm({
      title: `Archive saved view "${viewRecord.name}"?`,
      message: 'The view will be hidden from active saved-view shortcuts but remains in local backup data.',
      confirmLabel: 'Archive saved view',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Saved view archive cancelled',
      onConfirm: () => persistWithAudit(archiveSavedView(state, viewRecord.id), {
        workspaceId: viewRecord.workspaceId,
        entityType: 'SavedView',
        entityId: viewRecord.id,
        action: 'archive',
        summary: `Saved view ${viewRecord.name} archived`,
      }, 'Saved view archived locally'),
    })
  }

  return {
    archiveWorkspaceSearchView,
    createWorkspaceTag,
    saveWorkspaceSearchView,
  }
}
