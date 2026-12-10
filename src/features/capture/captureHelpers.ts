import type { CaptureNote } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { byWorkspace } from '../../lib/workspaceSelectors'

export function captureLinkOptions(data: LocalFirstData, workspaceId: string) {
  return [
    ...byWorkspace(data.assets, workspaceId).map((item) => ({ id: item.id, label: item.name, type: 'Asset' })),
    ...byWorkspace(data.services, workspaceId).map((item) => ({ id: item.id, label: item.name, type: 'Service' })),
    ...byWorkspace(data.procedures, workspaceId).map((item) => ({ id: item.id, label: item.title, type: 'Procedure' })),
    ...byWorkspace(data.knownIssues, workspaceId).map((item) => ({ id: item.id, label: item.title, type: 'Known Issue' })),
    ...byWorkspace(data.vendors, workspaceId).map((item) => ({ id: item.id, label: item.name, type: 'Vendor' })),
    ...byWorkspace(data.licenses, workspaceId).map((item) => ({ id: item.id, label: item.name, type: 'License' })),
    ...byWorkspace(data.contracts, workspaceId).map((item) => ({ id: item.id, label: item.name, type: 'Contract' })),
    ...byWorkspace(data.networkObjects, workspaceId).map((item) => ({ id: item.id, label: item.name, type: 'Network' })),
    ...byWorkspace(data.locations, workspaceId).map((item) => ({ id: item.id, label: item.name, type: 'Location' })),
    ...byWorkspace(data.users, workspaceId).map((item) => ({ id: item.id, label: item.displayName, type: 'User' })),
  ]
}

export type CaptureLinkOption = ReturnType<typeof captureLinkOptions>[number]

export function captureObjectName(data: LocalFirstData, id: string) {
  return data.assets.find((item) => item.id === id)?.name
    ?? data.services.find((item) => item.id === id)?.name
    ?? data.procedures.find((item) => item.id === id)?.title
    ?? data.knownIssues.find((item) => item.id === id)?.title
    ?? data.vendors.find((item) => item.id === id)?.name
    ?? data.licenses.find((item) => item.id === id)?.name
    ?? data.contracts.find((item) => item.id === id)?.name
    ?? data.networkObjects.find((item) => item.id === id)?.name
    ?? data.locations.find((item) => item.id === id)?.name
    ?? data.sites.find((item) => item.id === id)?.name
    ?? data.users.find((item) => item.id === id)?.displayName
    ?? id
}

export function findReviewTarget(data: LocalFirstData, note: CaptureNote) {
  const targets = [
    { collection: 'assets' as const, entityType: 'Asset', items: data.assets },
    { collection: 'services' as const, entityType: 'Service', items: data.services },
    { collection: 'procedures' as const, entityType: 'Procedure', items: data.procedures },
    { collection: 'knownIssues' as const, entityType: 'KnownIssue', items: data.knownIssues },
    { collection: 'locations' as const, entityType: 'Location', items: data.locations },
    { collection: 'sites' as const, entityType: 'Site', items: data.sites },
    { collection: 'users' as const, entityType: 'User', items: data.users },
    { collection: 'vendors' as const, entityType: 'Vendor', items: data.vendors },
    { collection: 'licenses' as const, entityType: 'License', items: data.licenses },
    { collection: 'contracts' as const, entityType: 'Contract', items: data.contracts },
    { collection: 'networkObjects' as const, entityType: 'NetworkObject', items: data.networkObjects },
  ]
  for (const target of targets) {
    const item = target.items.find((candidate) => candidate.workspaceId === note.workspaceId && note.linkedObjectIds.includes(candidate.id) && !candidate.archivedAt)
    if (item) return { collection: target.collection, entityType: target.entityType, item }
  }
  return null
}
