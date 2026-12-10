import type { InfraData } from '../types/dataContracts'

export const byWorkspace = <T extends { workspaceId: string; archivedAt?: string }>(items: T[], workspaceId: string) =>
  items.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)

export function getWorkspace(data: InfraData, workspaceId: string) {
  return data.workspaces.find((workspace) => workspace.id === workspaceId)
}

export function getSiteName(data: InfraData, id: string) {
  return data.sites.find((site) => site.id === id)?.name ?? 'Unknown site'
}

export function getLocationName(data: InfraData, id: string) {
  return data.locations.find((location) => location.id === id)?.name ?? 'Unknown location'
}

export function buildWorkspaceSearchHint(data: InfraData, workspaceId: string) {
  const assets = byWorkspace(data.assets, workspaceId).map((asset) => asset.name)
  const serviceNames = byWorkspace(data.services, workspaceId).map((service) => service.name)
  const preferredServices = serviceNames.filter((name) => /\b(vpn|backup|wifi|printing)\b/i.test(name))
  const users = byWorkspace(data.users, workspaceId).map((user) => user.displayName.split(/\s+/)[0]).filter(Boolean)
  const locations = byWorkspace(data.locations, workspaceId).map((location) => location.name)
  const candidates = [
    assets[0],
    ...preferredServices.slice(0, 3),
    users[0],
    locations[0],
  ].filter((item): item is string => Boolean(item))
  const unique = candidates.filter((item, index) => candidates.indexOf(item) === index).slice(0, 5)
  return unique.length ? `Try ${unique.join(', ')}.` : 'Start with an asset, user, service, location or known issue name.'
}
