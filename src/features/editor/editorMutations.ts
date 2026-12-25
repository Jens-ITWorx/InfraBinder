import type { AuditEventInput } from '../../lib/lifecycle'
import { mergeRecord } from '../../lib/storeMerge'
import type { EntityCollection, LocalFirstData } from '../../types/dataContracts'
import { upsertById } from '../shared/entityHelpers'

export type EditorSaveMutation<T extends { id: string }> = {
  next: LocalFirstData
  event: AuditEventInput
  status: string
  exists: boolean
  item: T
}

/** `opened` is the record as the form started with it; what changed in the store since then stays. */
export function withNewerChanges<T extends { id: string }>(data: LocalFirstData, collection: EntityCollection, form: T, opened?: { id: string }): T {
  const stored = (data[collection] as unknown as T[]).find((candidate) => candidate.id === form.id)
  return stored && opened?.id === form.id ? mergeRecord(opened as T, form, stored) : form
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
