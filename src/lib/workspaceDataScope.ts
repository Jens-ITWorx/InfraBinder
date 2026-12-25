import type { InfraData, LocalFirstData } from '../types/dataContracts'
import { collections } from './repositoryTypes'

type Row = Record<string, unknown> & { id: string; workspaceId?: string; archivedAt?: string }

const singleLinks = new Set(['siteId', 'locationId', 'assignedUserId', 'vendorId', 'parentNetworkObjectId', 'connectedNetworkObjectId', 'subnetId', 'linkedAssetId', 'linkedNetworkObjectId', 'rackId'])
const workspaceCache = new WeakMap<object, Map<string, LocalFirstData>>()

/**
 * The live records of one workspace, with every link to a record outside that
 * set removed. Generated output looks records up in this copy only, so an id or
 * name of another client can never end up in a document.
 */
export function scopeWorkspaceData(data: InfraData, workspaceId: string): LocalFirstData {
  let byId = workspaceCache.get(data)
  if (!byId) workspaceCache.set(data, byId = new Map())
  let scoped = byId.get(workspaceId)
  if (!scoped) {
    scoped = pruneLinks(mapCollections(data as LocalFirstData, (items, name) => name === 'templates' ? [] : items.filter((item) =>
      name === 'workspaces' ? item.id === workspaceId : item.workspaceId === workspaceId && !item.archivedAt)))
    byId.set(workspaceId, scoped)
  }
  return scoped
}

export function mapCollections(data: LocalFirstData, change: (items: Row[], name: keyof LocalFirstData) => Row[]) {
  return Object.fromEntries(collections.map((name) => [name, change((data[name] ?? []) as unknown as Row[], name)])) as unknown as LocalFirstData
}

export function pruneLinks(data: LocalFirstData): LocalFirstData {
  const known = new Set(collections.flatMap((name) => (data[name] as unknown as Row[]).map((item) => item.id)))
  const prune = (item: Row): Row => Object.fromEntries(Object.entries(item).map(([key, value]) => {
    if (key.endsWith('Ids') && Array.isArray(value)) return [key, value.filter((id) => known.has(id))]
    return [key, singleLinks.has(key) && value && !known.has(value as string) ? '' : value]
  })) as Row
  return mapCollections(data, (items, name) => {
    if (name === 'auditEvents') return items
    if (name === 'savedViews') return items.map((item) => ({ ...item, filters: prune(item.filters as Row) }))
    if (name === 'attachments') return items.filter((item) => known.has(item.linkedObjectId as string)).map(prune)
    if (name === 'documentVersions') return items.filter((item) => known.has(item.documentId as string))
    return items.map(prune)
  })
}

export type RecordScope = 'site' | 'location' | 'service' | 'asset'
/** `ids` holds what really belongs to the scope; `data` also keeps the sites, locations and racks needed to name a place. */
export type ScopedRecords = { data: LocalFirstData; ids: Set<string> }

/** Everything that belongs to one site, location, service or asset. Expects workspace-scoped data. */
export function scopeRecordData(data: LocalFirstData, scope: RecordScope, id: string): ScopedRecords {
  const ids = new Set([id])
  const physical = scope === 'site' || scope === 'location'
  const hits = (links?: Array<string | undefined>) => (links ?? []).some((link) => link !== undefined && ids.has(link))
  const claim = <T extends { id: string }>(items: T[], belongs: (item: T) => boolean) => {
    const found = items.filter((item) => ids.has(item.id) || belongs(item))
    found.forEach((item) => ids.add(item.id))
    return found
  }
  const placedHere = (item: { siteId?: string; locationId?: string }) => physical
    && (scope === 'site' && item.siteId ? item.siteId === id : hits([item.locationId]))
  const place = [...data.sites, ...data.locations].find((item) => item.id === id)
  const service = data.services.find((item) => item.id === id)
  const placeServiceIds = (place?.serviceIds ?? []).filter((serviceId) => !place?.derivedServiceIds?.includes(serviceId))

  const sites = claim(data.sites, () => false)
  const locations = claim(data.locations, (item) => scope === 'site' && item.siteId === id)
  const assets = claim(data.assets, (item) => placedHere(item)
    || Boolean(!item.siteId && !item.locationId && place?.assetIds?.includes(item.id))
    || Boolean(service && (service.assetIds.includes(item.id) || item.serviceIds.includes(id))))
  const users = claim(data.users, placedHere)
  const services = claim(data.services, (item) => physical
    && (hits(item.assetIds) || assets.some((asset) => asset.serviceIds.includes(item.id)) || placeServiceIds.includes(item.id)))
  const owners = physical ? [...assets, ...services, ...locations] : [...services, ...(scope === 'asset' ? assets : [])]
  const procedures = claim(data.procedures, (item) => scope !== 'asset'
    && (hits(item.relatedServiceIds) || (physical && hits(item.relatedAssetIds)) || owners.some((owner) => owner.procedureIds?.includes(item.id))))
  const placeIds = new Set([...data.assets, ...data.locations, ...data.networkObjects].map((item) => item.id))
  const knownIssues = claim(data.knownIssues, (item) => {
    // An issue about equipment elsewhere stays out, even when it shares a service with this place.
    const elsewhere = physical && item.linkedObjectIds.some((link) => placeIds.has(link)) && !item.linkedObjectIds.some((link) => placeIds.has(link) && ids.has(link))
    return !elsewhere && (hits(item.linkedObjectIds) || owners.some((owner) => owner.knownIssueIds?.includes(item.id)))
  })
  const linked = (item: { linkedAssetIds?: string[]; linkedServiceIds?: string[] }) => hits(item.linkedAssetIds) || hits(item.linkedServiceIds)
  const licenses = claim(data.licenses, (item) => linked(item) || hits(item.assignedUserIds))
  const contracts = claim(data.contracts, linked)
  const vendors = claim(data.vendors, (item) => linked(item) || [...licenses, ...contracts].some((entry) => entry.vendorId === item.id))
  const racks = claim(data.racks, placedHere)
  const inNetworkScope = (item: LocalFirstData['networkObjects'][number]) => placedHere(item)
    || (!(physical && (item.siteId || item.locationId)) && (linked(item) || hits(item.linkedLocationIds) || hits([item.parentNetworkObjectId])))
  // Ports can be listed before the switch they belong to, so look twice.
  claim(data.networkObjects, inNetworkScope)
  const networkObjects = claim(data.networkObjects, inNetworkScope)
  const rackUnits = claim(data.rackUnits, (item) => hits([item.rackId, item.linkedAssetId]))
  const ipAddressRecords = claim(data.ipAddressRecords, (item) => hits([item.linkedAssetId, item.linkedNetworkObjectId])
    || hits(item.linkedServiceIds) || (!item.linkedAssetId && hits([item.subnetId])))
  const captureNotes = claim(data.captureNotes, (item) => hits(item.linkedObjectIds))
  const documents = claim(data.documents, (item) => hits([item.scopeId]))
  const records = [...sites, ...locations, ...assets, ...users, ...services, ...procedures, ...knownIssues, ...licenses, ...contracts, ...vendors, ...networkObjects, ...ipAddressRecords, ...captureNotes, ...documents]
  const nearby = [...assets, ...networkObjects, ...racks, ...locations]

  return {
    ids,
    data: pruneLinks({
      ...data,
      sites: data.sites.filter((item) => ids.has(item.id) || nearby.some((record) => record.siteId === item.id)),
      locations: data.locations.filter((item) => ids.has(item.id) || nearby.some((record) => 'locationId' in record && record.locationId === item.id)),
      users,
      assets,
      services,
      procedures,
      knownIssues,
      licenses,
      contracts,
      vendors,
      networkObjects,
      racks: data.racks.filter((item) => ids.has(item.id) || rackUnits.some((unit) => unit.rackId === item.id)),
      rackUnits,
      ipAddressRecords,
      captureNotes,
      documents,
      documentVersions: data.documentVersions.filter((item) => ids.has(item.documentId)),
      procedureRuns: data.procedureRuns.filter((item) => ids.has(item.procedureId)),
      commandSnippets: data.commandSnippets.filter((item) => hits(item.relatedProcedureIds) || hits(item.relatedServiceIds)),
      attachments: claim(data.attachments, (item) => hits([item.linkedObjectId]) || contracts.some((contract) => contract.documentAttachmentIds.includes(item.id))),
      packExports: data.packExports.filter((item) => item.scopeId === id),
      savedViews: [],
      tags: data.tags.filter((tag) => records.some((record) => record.tagIds?.includes(tag.id))),
      auditEvents: data.auditEvents.filter((event) => ids.has(event.entityId)),
    }),
  }
}
