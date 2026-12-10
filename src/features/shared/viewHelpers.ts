import type { LocalFirstData } from '../../types/dataContracts'

export function entityActivity(data: LocalFirstData, entityId: string) {
  return (data.auditEvents ?? [])
    .filter((event) => event.entityId === entityId)
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
}

export function uniqueById<T extends { id: string }>(items: T[]) {
  return Array.from(new Map(items.map((item) => [item.id, item])).values())
}
