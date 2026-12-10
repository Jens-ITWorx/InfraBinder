import type { AuditEventInput } from '../../lib/lifecycle'
import type { EntityCollection, LocalFirstData } from '../../types/dataContracts'
import { upsertById } from '../shared/entityHelpers'

export type EditorSaveMutation<T extends { id: string }> = {
  next: LocalFirstData
  event: AuditEventInput
  status: string
  exists: boolean
  item: T
}

export function buildEditorSaveMutation<T extends { id: string }>({
  data,
  collection,
  item,
  entityType,
  entityLabel,
  entityName,
  workspaceId,
}: {
  data: LocalFirstData
  collection: EntityCollection
  item: T
  entityType: string
  entityLabel: string
  entityName: string
  workspaceId: string
}): EditorSaveMutation<T> {
  const current = data[collection] as unknown as T[]
  const exists = current.some((candidate) => candidate.id === item.id)
  return {
    next: {
      ...data,
      [collection]: upsertById(current, item),
    } as LocalFirstData,
    event: {
      workspaceId,
      entityType,
      entityId: item.id,
      action: exists ? 'update' : 'create',
      summary: `${entityLabel} ${entityName} ${exists ? 'updated' : 'created'}`,
    },
    status: exists ? `${entityLabel} saved locally` : `${entityLabel} created locally`,
    exists,
    item,
  }
}
