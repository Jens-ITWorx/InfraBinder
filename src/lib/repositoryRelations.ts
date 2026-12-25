import type { AttachmentLinkedObjectType } from '../types'
import type { EntityCollection, LocalFirstData } from '../types/dataContracts'

type ScopedRecord = { id: string; workspaceId: string }

const attachmentCollections: Record<Exclude<AttachmentLinkedObjectType, 'workspace'>, EntityCollection> = {
  site: 'sites',
  location: 'locations',
  asset: 'assets',
  user: 'users',
  service: 'services',
  procedure: 'procedures',
  knownIssue: 'knownIssues',
  captureNote: 'captureNotes',
  document: 'documents',
  vendor: 'vendors',
  license: 'licenses',
  contract: 'contracts',
  networkObject: 'networkObjects',
  rack: 'racks',
}

const captureLinkCollections: EntityCollection[] = [
  'assets', 'users', 'services', 'procedures', 'knownIssues', 'locations', 'sites', 'networkObjects', 'vendors', 'licenses', 'contracts',
]
const issueLinkCollections: EntityCollection[] = ['assets', 'services', 'procedures', 'locations', 'networkObjects']

/**
 * Removes links that point outside the workspace or at a record that no longer
 * exists. An archived record still exists: its links and attachments must
 * survive so that restoring it brings everything back.
 */
export function sanitizeRelations(data: LocalFirstData): LocalFirstData {
  const indexes = new Map<EntityCollection, Map<string, Set<string>>>()
  const exists = (collection: EntityCollection, workspaceId: string, id: string) => {
    let index = indexes.get(collection)
    if (!index) indexes.set(collection, index = indexByWorkspace(data[collection] as unknown as ScopedRecord[]))
    return index.get(workspaceId)?.has(id) ?? false
  }
  const many = (collection: EntityCollection, workspaceId: string, ids: string[] | undefined) =>
    (ids ?? []).filter((id) => exists(collection, workspaceId, id))
  const one = (collection: EntityCollection, workspaceId: string, id: string | undefined) =>
    id && exists(collection, workspaceId, id) ? id : ''
  const workspaceIds = new Set(data.workspaces.map((item) => item.id))

  return {
    ...data,
    sites: data.sites.map((site) => ({
      ...site,
      assetIds: many('assets', site.workspaceId, site.assetIds),
      serviceIds: many('services', site.workspaceId, site.serviceIds),
    })),
    locations: data.locations.map((location) => ({
      ...location,
      siteId: one('sites', location.workspaceId, location.siteId),
      assetIds: many('assets', location.workspaceId, location.assetIds),
      serviceIds: many('services', location.workspaceId, location.serviceIds),
      knownIssueIds: many('knownIssues', location.workspaceId, location.knownIssueIds),
      procedureIds: many('procedures', location.workspaceId, location.procedureIds),
    })),
    users: data.users.map((user) => ({
      ...user,
      siteId: user.siteId && one('sites', user.workspaceId, user.siteId),
      locationId: user.locationId && one('locations', user.workspaceId, user.locationId),
      assetIds: many('assets', user.workspaceId, user.assetIds),
      serviceIds: many('services', user.workspaceId, user.serviceIds),
    })),
    assets: data.assets.map((asset) => ({
      ...asset,
      siteId: one('sites', asset.workspaceId, asset.siteId),
      locationId: one('locations', asset.workspaceId, asset.locationId),
      assignedUserId: asset.assignedUserId && one('users', asset.workspaceId, asset.assignedUserId),
      serviceIds: many('services', asset.workspaceId, asset.serviceIds),
      procedureIds: many('procedures', asset.workspaceId, asset.procedureIds),
      knownIssueIds: many('knownIssues', asset.workspaceId, asset.knownIssueIds),
    })),
    services: data.services.map((service) => ({
      ...service,
      assetIds: many('assets', service.workspaceId, service.assetIds),
      procedureIds: many('procedures', service.workspaceId, service.procedureIds),
      knownIssueIds: many('knownIssues', service.workspaceId, service.knownIssueIds),
    })),
    procedures: data.procedures.map((procedure) => ({
      ...procedure,
      relatedAssetIds: many('assets', procedure.workspaceId, procedure.relatedAssetIds),
      relatedServiceIds: many('services', procedure.workspaceId, procedure.relatedServiceIds),
    })),
    procedureRuns: data.procedureRuns.filter((run) => exists('procedures', run.workspaceId, run.procedureId)),
    commandSnippets: data.commandSnippets.map((snippet) => ({
      ...snippet,
      relatedProcedureIds: many('procedures', snippet.workspaceId, snippet.relatedProcedureIds),
      relatedServiceIds: many('services', snippet.workspaceId, snippet.relatedServiceIds),
    })),
    knownIssues: data.knownIssues.map((issue) => ({
      ...issue,
      linkedObjectIds: (issue.linkedObjectIds ?? []).filter((id) =>
        issueLinkCollections.some((collection) => exists(collection, issue.workspaceId, id))),
      procedureIds: many('procedures', issue.workspaceId, issue.procedureIds),
    })),
    vendors: data.vendors.map((vendor) => ({
      ...vendor,
      linkedAssetIds: many('assets', vendor.workspaceId, vendor.linkedAssetIds),
      linkedServiceIds: many('services', vendor.workspaceId, vendor.linkedServiceIds),
      linkedContractIds: many('contracts', vendor.workspaceId, vendor.linkedContractIds),
    })),
    licenses: data.licenses.map((license) => ({
      ...license,
      vendorId: one('vendors', license.workspaceId, license.vendorId),
      seatCount: Number(license.seatCount ?? 0),
      assignedUserIds: many('users', license.workspaceId, license.assignedUserIds),
      linkedAssetIds: many('assets', license.workspaceId, license.linkedAssetIds),
      linkedServiceIds: many('services', license.workspaceId, license.linkedServiceIds),
    })),
    contracts: data.contracts.map((contract) => ({
      ...contract,
      vendorId: one('vendors', contract.workspaceId, contract.vendorId),
      documentAttachmentIds: many('attachments', contract.workspaceId, contract.documentAttachmentIds),
      linkedAssetIds: many('assets', contract.workspaceId, contract.linkedAssetIds),
      linkedServiceIds: many('services', contract.workspaceId, contract.linkedServiceIds),
    })),
    networkObjects: data.networkObjects.map((item) => ({
      ...item,
      siteId: one('sites', item.workspaceId, item.siteId),
      locationId: one('locations', item.workspaceId, item.locationId),
      parentNetworkObjectId: item.parentNetworkObjectId === item.id ? '' : one('networkObjects', item.workspaceId, item.parentNetworkObjectId),
      ...(item.connectedNetworkObjectId === undefined ? {} : {
        connectedNetworkObjectId: item.connectedNetworkObjectId === item.id ? '' : one('networkObjects', item.workspaceId, item.connectedNetworkObjectId),
      }),
      linkedAssetIds: many('assets', item.workspaceId, item.linkedAssetIds),
      linkedServiceIds: many('services', item.workspaceId, item.linkedServiceIds),
      linkedLocationIds: many('locations', item.workspaceId, item.linkedLocationIds),
      linkedVendorIds: many('vendors', item.workspaceId, item.linkedVendorIds),
      linkedContractIds: many('contracts', item.workspaceId, item.linkedContractIds),
      linkedKnownIssueIds: many('knownIssues', item.workspaceId, item.linkedKnownIssueIds),
    })),
    ipAddressRecords: data.ipAddressRecords.map((item) => ({
      ...item,
      subnetId: one('networkObjects', item.workspaceId, item.subnetId),
      linkedAssetId: one('assets', item.workspaceId, item.linkedAssetId),
      linkedNetworkObjectId: one('networkObjects', item.workspaceId, item.linkedNetworkObjectId),
      linkedServiceIds: many('services', item.workspaceId, item.linkedServiceIds),
    })),
    racks: data.racks.map((rack) => ({
      ...rack,
      siteId: one('sites', rack.workspaceId, rack.siteId),
      locationId: one('locations', rack.workspaceId, rack.locationId),
    })),
    rackUnits: data.rackUnits
      .filter((unit) => exists('racks', unit.workspaceId, unit.rackId))
      .map((unit) => ({ ...unit, linkedAssetId: one('assets', unit.workspaceId, unit.linkedAssetId) })),
    captureNotes: data.captureNotes.map((note) => ({
      ...note,
      linkedObjectIds: [...new Set(note.linkedObjectIds ?? [])].filter((id) =>
        captureLinkCollections.some((collection) => exists(collection, note.workspaceId, id))),
    })),
    attachments: data.attachments.filter((item) => item.linkedObjectType === 'workspace'
      ? item.linkedObjectId === item.workspaceId && workspaceIds.has(item.workspaceId)
      : exists(attachmentCollections[item.linkedObjectType] ?? 'networkObjects', item.workspaceId, item.linkedObjectId)),
    documentVersions: data.documentVersions.filter((version) => exists('documents', version.workspaceId, version.documentId)),
  }
}

function indexByWorkspace(items: ScopedRecord[]) {
  const index = new Map<string, Set<string>>()
  for (const item of items) {
    const ids = index.get(item.workspaceId)
    if (ids) ids.add(item.id)
    else index.set(item.workspaceId, new Set([item.id]))
  }
  return index
}

/** Older CSV imports gave rows with one name a single id, so an edit to one changed them all. */
export function repairDuplicateIds<T extends { id: string; workspaceId?: string }>(items: T[]): T[] {
  const seen = new Map<string, string | undefined>()
  if (items.every((item) => !seen.has(item.id) && seen.set(item.id, item.workspaceId))) return items
  seen.clear()
  const taken = new Set(items.map((item) => item.id))
  return items.map((item) => {
    if (!seen.has(item.id)) {
      seen.set(item.id, item.workspaceId)
      return item
    }
    // The same id in another workspace is left alone: links there use it.
    if (seen.get(item.id) !== item.workspaceId) return item
    let suffix = 2
    while (taken.has(`${item.id}-${suffix}`)) suffix += 1
    const id = `${item.id}-${suffix}`
    taken.add(id)
    return { ...item, id }
  })
}
