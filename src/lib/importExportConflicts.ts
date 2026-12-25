import type { Asset, IpAddressRecord, NetworkObject, Template, User } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { mergeCollections, type CountKey, type ImportCollectionKey, type ImportConflict, type ImportConflictType } from './importExportTypes'

type NaturalRecord = { id: string; workspaceId?: string; archivedAt?: string }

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

  // A natural key only means something within one workspace: every customer may
  // have a VLAN 10, a "DNS" service and a "Microsoft" vendor.
  const matchByKey = <T extends NaturalRecord>(type: ImportConflictType, collection: CountKey, keysOf: (item: T) => unknown[], describe: (item: T) => string) => {
    const incomingItems = incoming[collection] as unknown as T[]
    const localItems = localData[collection] as unknown as T[]
    const incomingIds = new Set(incomingItems.map((item) => item.id))
    const localIds = new Set(localItems.map((item) => item.id))
    const byKey = new Map<string, string>()
    const scopedKeys = (item: T) => keysOf(item).map(normalizeKey).filter(Boolean).map((key) => `${item.workspaceId ?? ''}\n${key}`)
    for (const item of localItems) {
      // A record that the file also holds under its own id is not a second match.
      if (!item.archivedAt && !incomingIds.has(item.id)) for (const key of scopedKeys(item)) byKey.set(key, item.id)
    }
    for (const item of incomingItems) {
      if (localIds.has(item.id)) continue
      const localId = scopedKeys(item).map((key) => byKey.get(key)).find(Boolean)
      if (localId) conflicts.push(conflict(type, collection, item.id, describe(item), localId, item.workspaceId))
    }
  }
  matchByKey<Asset>('duplicate-asset-tag', 'assets', (item) => [item.assetTag], (item) => `Duplicate asset tag: ${item.assetTag}`)
  matchByKey<User>('duplicate-user-identity', 'users', (item) => [item.username && `name ${item.username}`, item.email && `mail ${item.email}`], (item) => `Duplicate user username/email: ${item.displayName}`)
  const byName = (type: ImportConflictType, collection: CountKey) => matchByKey<NaturalRecord & { name?: string; title?: string }>(
    type, collection, (item) => [item.name ?? item.title], (item) => `Duplicate ${labelForCollection(collection).toLowerCase()}: ${item.name ?? item.title}`)
  byName('duplicate-service-name', 'services')
  byName('duplicate-procedure-title', 'procedures')
  byName('duplicate-command-title', 'commandSnippets')
  byName('duplicate-vendor-name', 'vendors')
  byName('duplicate-license-name', 'licenses')
  byName('duplicate-contract-name', 'contracts')
  byName('duplicate-tag-name', 'tags')
  matchByKey<Template>('duplicate-template', 'templates', (item) => [`${item.templateType} ${item.name}`], (item) => `Duplicate template: ${item.name}`)
  matchByKey<NetworkObject>('duplicate-network-vlan', 'networkObjects', (item) => [item.networkType === 'vlan' && item.vlanId], (item) => `Duplicate VLAN ID: ${item.vlanId}`)
  matchByKey<NetworkObject>('duplicate-network-subnet', 'networkObjects', (item) => [item.networkType === 'subnet' && item.cidr], (item) => `Duplicate subnet CIDR: ${item.cidr}`)
  matchByKey<IpAddressRecord>('duplicate-ip-address', 'ipAddressRecords', (item) => [item.ipAddress], (item) => `Duplicate IP address: ${item.ipAddress}`)

  return dedupeConflicts(conflicts)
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
  return String(value || '').trim().toLowerCase()
}
