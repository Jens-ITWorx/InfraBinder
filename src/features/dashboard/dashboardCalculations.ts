import type { LocalFirstData } from '../../types/dataContracts'

export function average(values: number[]) {
  if (!values.length) return 0
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

export function countTaggedItems(data: LocalFirstData, workspaceId: string, tagId: string) {
  const collections = [
    data.sites,
    data.locations,
    data.users,
    data.assets,
    data.services,
    data.procedures,
    data.knownIssues,
    data.captureNotes,
    data.networkObjects,
    data.vendors,
    data.licenses,
    data.contracts,
    data.documents,
  ] as { workspaceId: string; archivedAt?: string; tagIds?: string[] }[][]
  return collections.flat().filter((item) => item.workspaceId === workspaceId && !item.archivedAt && item.tagIds?.includes(tagId)).length
}

export function formatRelativeTime(value: string) {
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return 'Unknown'
  const diffMs = Date.now() - timestamp
  const minutes = Math.max(0, Math.round(diffMs / 60_000))
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return `${days}d ago`
}

export function formatDate(value: string) {
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return 'Unknown'
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(timestamp))
}
