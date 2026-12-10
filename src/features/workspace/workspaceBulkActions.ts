import {
  bulkAddTagItems,
  bulkArchiveItems,
  bulkMarkReviewedItems,
  bulkRemoveTagItems,
} from '../../lib/product'
import type { WorkspaceActionOptions } from './workspaceActionTypes'

export function buildWorkspaceBulkActions({
  state,
  activeWorkspace,
  persistWithAudit,
  requestConfirm,
}: WorkspaceActionOptions) {
  const bulkMarkAssetsReviewed = (ids: string[]) => {
    if (!ids.length) return
    const next = bulkMarkReviewedItems(state, 'assets', ids)
    persistWithAudit(next, {
      workspaceId: activeWorkspace.id,
      entityType: 'Asset',
      entityId: activeWorkspace.id,
      action: 'review',
      summary: `${ids.length} assets marked as reviewed`,
    }, `${ids.length} assets marked as reviewed`)
  }

  const bulkArchiveAssets = (ids: string[]) => {
    if (!ids.length) return
    requestConfirm({
      title: `Archive ${ids.length} assets?`,
      message: 'Selected assets will be hidden from normal workspace flows but remain available in Archived Items.',
      confirmLabel: 'Archive selected assets',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Bulk archive cancelled',
      onConfirm: () => {
        const next = bulkArchiveItems(state, 'assets', ids)
        persistWithAudit(next, {
          workspaceId: activeWorkspace.id,
          entityType: 'Asset',
          entityId: activeWorkspace.id,
          action: 'archive',
          summary: `${ids.length} assets archived`,
        }, `${ids.length} assets archived`)
      },
    })
  }

  const bulkAddAssetTag = (ids: string[], tagId: string) => {
    if (!ids.length || !tagId) return
    const tag = state.tags.find((item) => item.id === tagId)
    const next = bulkAddTagItems(state, 'assets', ids, tagId)
    persistWithAudit(next, {
      workspaceId: activeWorkspace.id,
      entityType: 'Asset',
      entityId: activeWorkspace.id,
      action: 'update',
      summary: `${ids.length} assets tagged${tag ? ` with ${tag.name}` : ''}`,
    }, `${ids.length} assets tagged${tag ? ` with ${tag.name}` : ''}`)
  }

  const bulkRemoveAssetTag = (ids: string[], tagId: string) => {
    if (!ids.length || !tagId) return
    const tag = state.tags.find((item) => item.id === tagId)
    const next = bulkRemoveTagItems(state, 'assets', ids, tagId)
    persistWithAudit(next, {
      workspaceId: activeWorkspace.id,
      entityType: 'Asset',
      entityId: activeWorkspace.id,
      action: 'update',
      summary: `${ids.length} assets untagged${tag ? ` from ${tag.name}` : ''}`,
    }, `${ids.length} assets untagged${tag ? ` from ${tag.name}` : ''}`)
  }

  return {
    bulkAddAssetTag,
    bulkArchiveAssets,
    bulkMarkAssetsReviewed,
    bulkRemoveAssetTag,
  }
}
