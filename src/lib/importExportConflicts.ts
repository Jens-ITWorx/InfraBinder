import type { LocalFirstData } from '../types/dataContracts'
import { mergeCollections, type CountKey, type ImportCollectionKey, type ImportConflict, type ImportConflictType } from './importExportTypes'

export function detectImportConflicts(incoming: LocalFirstData, localData: LocalFirstData): ImportConflict[] {
  const conflicts: ImportConflict[] = []
  const localWorkspacesById = new Map(localData.workspaces.map((workspace) => [workspace.id, workspace]))
  const localWorkspaceByName = new Map(localData.workspaces.map((workspace) => [normalizeKey(workspace.name), workspace]))

  incoming.workspaces.forEach((workspace) => {
    const sameId = localWorkspacesById.get(workspace.id)
    if (sameId) conflicts.push(conflict('workspace-id', 'workspaces', workspace.id, `Workspace ID already exists: ${workspace.id}`, sameId.id))
    const sameName = localWorkspaceByName.get(normalizeKey(workspace.name))
    if (sameName && sameName.id !== workspace.id) conflicts.push(conflict('workspace-name', 'workspaces', workspace.id, `Workspace name already exists: ${workspace.name}`, sameName.id))
  })

  mergeCollections.forEach((collection) => {
    if (collection === 'workspaces') return
    const localItems = localData[collection] as { id: string; workspaceId?: string; archivedAt?: string }[]
    const localIds = new Set(localItems.map((item) => item.id))
    ;(incoming[collection] as { id: string; workspaceId?: string; archivedAt?: string }[]).forEach((item) => {
      if (localIds.has(item.id)) conflicts.push(conflict('object-id', collection, item.id, `${labelForCollection(collection)} ID already exists: ${item.id}`, item.id, item.workspaceId))
    })
  })

  incoming.assets.forEach((asset) => {
    if (!asset.assetTag?.trim()) return
    const local = localData.assets.find((item) => !item.archivedAt && item.id !== asset.id && normalizeKey(item.assetTag) === normalizeKey(asset.assetTag))
    if (local) conflicts.push(conflict('duplicate-asset-tag', 'assets', asset.id, `Duplicate asset tag: ${asset.assetTag}`, local.id, asset.workspaceId))
  })
  incoming.users.forEach((user) => {
    const local = localData.users.find((item) => !item.archivedAt && item.id !== user.id && ((user.username && normalizeKey(item.username) === normalizeKey(user.username)) || (user.email && normalizeKey(item.email) === normalizeKey(user.email))))
    if (local) conflicts.push(conflict('duplicate-user-identity', 'users', user.id, `Duplicate user username/email: ${user.displayName}`, local.id, user.workspaceId))
  })
  incoming.services.forEach((service) => pushNameConflict(conflicts, 'duplicate-service-name', 'services', service, localData.services, service.name))
  incoming.procedures.forEach((procedure) => pushNameConflict(conflicts, 'duplicate-procedure-title', 'procedures', procedure, localData.procedures, procedure.title))
  incoming.commandSnippets.forEach((snippet) => pushNameConflict(conflicts, 'duplicate-command-title', 'commandSnippets', snippet, localData.commandSnippets, snippet.title))
  incoming.vendors.forEach((vendor) => pushNameConflict(conflicts, 'duplicate-vendor-name', 'vendors', vendor, localData.vendors, vendor.name))
  incoming.licenses.forEach((license) => pushNameConflict(conflicts, 'duplicate-license-name', 'licenses', license, localData.licenses, license.name))
  incoming.contracts.forEach((contract) => pushNameConflict(conflicts, 'duplicate-contract-name', 'contracts', contract, localData.contracts, contract.name))
  incoming.tags.forEach((tag) => pushNameConflict(conflicts, 'duplicate-tag-name', 'tags', tag, localData.tags, tag.name))
  incoming.templates.forEach((template) => {
    const local = localData.templates.find((item) => !item.archivedAt && item.id !== template.id && item.templateType === template.templateType && normalizeKey(item.name) === normalizeKey(template.name))
    if (local) conflicts.push(conflict('duplicate-template', 'templates', template.id, `Duplicate template: ${template.name}`, local.id))
  })
  incoming.networkObjects.forEach((networkObject) => {
    if (networkObject.networkType === 'vlan' && networkObject.vlanId) {
      const local = localData.networkObjects.find((item) => !item.archivedAt && item.id !== networkObject.id && item.networkType === 'vlan' && item.vlanId === networkObject.vlanId)
      if (local) conflicts.push(conflict('duplicate-network-vlan', 'networkObjects', networkObject.id, `Duplicate VLAN ID: ${networkObject.vlanId}`, local.id, networkObject.workspaceId))
    }
    if (networkObject.networkType === 'subnet' && networkObject.cidr?.trim()) {
      const local = localData.networkObjects.find((item) => !item.archivedAt && item.id !== networkObject.id && item.networkType === 'subnet' && normalizeKey(item.cidr) === normalizeKey(networkObject.cidr))
      if (local) conflicts.push(conflict('duplicate-network-subnet', 'networkObjects', networkObject.id, `Duplicate subnet CIDR: ${networkObject.cidr}`, local.id, networkObject.workspaceId))
    }
  })
  incoming.ipAddressRecords.forEach((record) => {
    if (!record.ipAddress?.trim()) return
    const local = localData.ipAddressRecords.find((item) => !item.archivedAt && item.id !== record.id && item.workspaceId === record.workspaceId && normalizeKey(item.ipAddress) === normalizeKey(record.ipAddress))
    if (local) conflicts.push(conflict('duplicate-ip-address', 'ipAddressRecords', record.id, `Duplicate IP address: ${record.ipAddress}`, local.id, record.workspaceId))
  })

  return dedupeConflicts(conflicts)
}

function pushNameConflict<T extends { id: string; workspaceId?: string; archivedAt?: string }>(
  conflicts: ImportConflict[],
  type: ImportConflictType,
  collection: CountKey,
  incoming: T,
  localItems: (T & { name?: string; title?: string })[],
  label: string,
) {
  if (!label?.trim()) return
  const local = localItems.find((item) => !item.archivedAt && item.id !== incoming.id && normalizeKey(item.name ?? item.title) === normalizeKey(label))
  if (local) conflicts.push(conflict(type, collection, incoming.id, `Duplicate ${labelForCollection(collection).toLowerCase()}: ${label}`, local.id, incoming.workspaceId))
}

function conflict(type: ImportConflictType, collection: CountKey, incomingId: string, label: string, localId?: string, workspaceId?: string): ImportConflict {
  return { type, collection, incomingId, localId, workspaceId, label, action: 'skip-by-default' }
}

function dedupeConflicts(conflicts: ImportConflict[]) {
  return [...new Map(conflicts.map((item) => [`${item.type}:${item.collection}:${item.incomingId}:${item.localId ?? ''}`, item])).values()]
}

export function labelForCollection(collection: ImportCollectionKey) {
  return collection.replace(/([A-Z])/g, ' $1').replace(/^./, (char) => char.toUpperCase())
}

export function normalizeKey(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}
