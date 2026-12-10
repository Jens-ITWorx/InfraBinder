import type { InfraData } from '../types/dataContracts'

export const lines = (items: string[]) => items.map((item) => `- ${item}`).join('\n')

export function describeLinkedObject(data: InfraData, id: string) {
  return data.workspaces.find((workspace) => workspace.id === id)?.name
    ?? data.sites.find((site) => site.id === id)?.name
    ?? data.locations.find((location) => location.id === id)?.name
    ?? data.assets.find((asset) => asset.id === id)?.name
    ?? data.users.find((user) => user.id === id)?.displayName
    ?? data.services.find((service) => service.id === id)?.name
    ?? data.procedures.find((procedure) => procedure.id === id)?.title
    ?? data.knownIssues.find((issue) => issue.id === id)?.title
    ?? data.vendors?.find((vendor) => vendor.id === id)?.name
    ?? data.licenses?.find((license) => license.id === id)?.name
    ?? data.contracts?.find((contract) => contract.id === id)?.name
    ?? data.networkObjects?.find((networkObject) => networkObject.id === id)?.name
    ?? data.racks?.find((rack) => rack.id === id)?.name
    ?? id
}

export function assetRackPosition(data: InfraData, assetId: string) {
  const unit = data.rackUnits?.find((item) => item.linkedAssetId === assetId && !item.archivedAt)
  if (!unit) return ''
  const rack = data.racks?.find((item) => item.id === unit.rackId && item.workspaceId === unit.workspaceId && !item.archivedAt)
  return rack ? `${rack.name} U${unit.unit}` : `U${unit.unit}`
}

export function names<T extends { id: string }>(ids: string[], items: T[], primary: keyof T = 'name' as keyof T, fallback?: keyof T) {
  const values = ids
    .map((id) => {
      const item = items.find((candidate) => candidate.id === id)
      if (!item) return id
      return String(item[primary] ?? (fallback ? item[fallback] : '') ?? id)
    })
    .filter(Boolean)
  return values.length ? values.join(', ') : 'None linked'
}

export function formatAttachmentSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${Math.round(size / 1024)} KB`
  return `${size} B`
}
