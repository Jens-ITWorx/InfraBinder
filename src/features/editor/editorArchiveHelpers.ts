import type { ConfirmActionKind, ConfirmEntityType } from '../../lib/confirmActions'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { ViewId } from '../../types/appContracts'
import type { EntityCollection, LocalFirstData } from '../../types/dataContracts'
import { archiveById, deleteById } from '../shared/entityHelpers'

export type EditorArchiveActionOptions = {
  state: LocalFirstData
  activeWorkspaceId: string
  persistState: (next: LocalFirstData, status?: string) => void
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  requestEntityConfirm: (
    action: ConfirmActionKind,
    entityType: ConfirmEntityType,
    name: string,
    onConfirm: () => void,
    cancelStatus: string,
  ) => void
  setActiveWorkspaceId: (workspaceId: string) => void
  setView: (view: ViewId) => void
}

type ArchiveEntityOptions = Pick<EditorArchiveActionOptions, 'state' | 'persistWithAudit' | 'requestEntityConfirm'>
type DeleteEntityOptions = Pick<EditorArchiveActionOptions, 'state' | 'persistState' | 'requestEntityConfirm'>

export function archiveEntity<T extends { id: string; workspaceId: string }>(
  { state, persistWithAudit, requestEntityConfirm }: ArchiveEntityOptions,
  collection: EntityCollection,
  confirmType: ConfirmEntityType,
  auditType: string,
  name: string,
  item: T,
  status: string,
) {
  requestEntityConfirm('archive', confirmType, name, () => {
    const current = state[collection] as unknown as T[]
    persistWithAudit({ ...state, [collection]: archiveById(current, item.id) } as LocalFirstData, {
      workspaceId: item.workspaceId,
      entityType: auditType,
      entityId: item.id,
      action: 'archive',
      summary: `${confirmType} ${name} archived`,
    }, status)
  }, 'Archive cancelled')
}

export function deleteEntity<T extends { id: string }>(
  { state, persistState, requestEntityConfirm }: DeleteEntityOptions,
  collection: EntityCollection,
  confirmType: ConfirmEntityType,
  name: string,
  item: T,
  status: string,
) {
  requestEntityConfirm('delete', confirmType, name, () => {
    const current = state[collection] as unknown as T[]
    persistState({ ...state, [collection]: deleteById(current, item.id) } as LocalFirstData, status)
  }, 'Delete cancelled')
}
