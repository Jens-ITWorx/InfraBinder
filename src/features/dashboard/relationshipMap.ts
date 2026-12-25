import type { LocalFirstData } from '../../types/dataContracts'
import type { ViewId } from '../../types/appContracts'
import type { ObjectFocus } from '../../lib/objectFocus'
import { isActiveCaptureStatus } from '../../lib/capture'
import type { AttentionLaneId, AttentionModel } from '../../lib/attention'

export type MapNodeId = 'capture' | 'sites' | 'locations' | 'assets' | 'services' | 'procedures' | 'network' | 'commercial' | 'knownIssues'
export type LensId = 'documentation' | 'review' | 'network' | 'renewals' | 'capture'

export type MapNode = {
  id: MapNodeId
  label: string
  count: number
  unit: string
  target: ViewId
  /** Shown only on hover, focus or when a lens touches this node. */
  facts: string[]
}

export type MapEdge = {
  /** "intake" feeds raw notes into the chain; "link" counts real relations between layers. */
  kind: 'intake' | 'link'
  from: MapNodeId
  to: MapNodeId
  /** Real links between the two layers. */
  links: number
  /** Downstream records that have at least one link from the upstream layer. */
  covered: number
  /** Downstream records in total, for "covered of total". */
  total: number
  label: string
}

/** `focus` opens the record itself; items without one only open the full list. */
export type LensItem = { id: string; node: MapNodeId | 'elsewhere'; title: string; detail: string; focus?: ObjectFocus }

export type Lens = {
  id: LensId
  label: string
  count: number
  perNode: Partial<Record<MapNodeId | 'elsewhere', number>>
  items: LensItem[]
  target: ViewId
}

export type RelationshipMap = {
  nodes: Record<MapNodeId, MapNode>
  edges: MapEdge[]
  lenses: Lens[]
}

const live = <T extends { workspaceId: string; archivedAt?: string }>(items: T[] | undefined, workspaceId: string) =>
  (items ?? []).filter((item) => item.workspaceId === workspaceId && !item.archivedAt)

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/**
 * The overview's relationship map: the real chain Capture → Site → Location →
 * Asset → Service → Procedure with Network, Vendors and Known issues hanging
 * off it. Every lens count equals the matching attention lane count.
 */
export function buildRelationshipMap(data: LocalFirstData, workspaceId: string, attention: AttentionModel): RelationshipMap {
  const sites = live(data.sites, workspaceId)
  const locations = live(data.locations, workspaceId)
  const assets = live(data.assets, workspaceId)
  const services = live(data.services, workspaceId)
  const procedures = live(data.procedures, workspaceId)
  const knownIssues = live(data.knownIssues, workspaceId)
  const networkObjects = live(data.networkObjects, workspaceId)
  const ipRecords = live(data.ipAddressRecords, workspaceId)
  const racks = live(data.racks, workspaceId)
  const vendors = live(data.vendors, workspaceId)
  const licenses = live(data.licenses, workspaceId)
  const contracts = live(data.contracts, workspaceId)
  const captures = (data.captureNotes ?? []).filter((note) => note.workspaceId === workspaceId && !note.archivedAt && isActiveCaptureStatus(note.status))

  const siteIds = new Set(sites.map((item) => item.id))
  const locationIds = new Set(locations.map((item) => item.id))
  const assetIds = new Set(assets.map((item) => item.id))
  const serviceIds = new Set(services.map((item) => item.id))
  const procedureIds = new Set(procedures.map((item) => item.id))

  const locationsWithSite = locations.filter((item) => siteIds.has(item.siteId))
  const assetsWithLocation = assets.filter((item) => locationIds.has(item.locationId))
  const serviceAssetPairs = services.flatMap((service) => (service.assetIds ?? []).filter((id) => assetIds.has(id)).map((id) => [service.id, id] as const))
  const servicesWithAssets = new Set(serviceAssetPairs.map(([serviceId]) => serviceId))
  const serviceProcedurePairs = services.flatMap((service) => (service.procedureIds ?? []).filter((id) => procedureIds.has(id)).map((id) => [service.id, id] as const))
  const proceduresWithService = new Set(serviceProcedurePairs.map(([, procedureId]) => procedureId))
  const networkAssetLinks = networkObjects.flatMap((item) => (item.linkedAssetIds ?? []).filter((id) => assetIds.has(id)))
  const networkWithAssets = networkObjects.filter((item) => (item.linkedAssetIds ?? []).some((id) => assetIds.has(id)))
  const commercialServiceLinks = [...vendors.flatMap((item) => item.linkedServiceIds ?? []), ...licenses.flatMap((item) => item.linkedServiceIds ?? []), ...contracts.flatMap((item) => item.linkedServiceIds ?? [])].filter((id) => serviceIds.has(id))
  const commercialWithServices = [...vendors, ...licenses, ...contracts].filter((item) => (item.linkedServiceIds ?? []).some((id) => serviceIds.has(id)))
  const issueLinks = knownIssues.flatMap((item) => (item.linkedObjectIds ?? []).filter((id) => serviceIds.has(id) || assetIds.has(id) || procedureIds.has(id)))
  const issuesLinked = knownIssues.filter((item) => (item.linkedObjectIds ?? []).some((id) => serviceIds.has(id) || assetIds.has(id) || procedureIds.has(id)))
  const openIssues = knownIssues.filter((item) => item.status !== 'resolved')
  const renewals = attention.inputs.renewals
  const renewalsActionable = renewals.filter((item) => item.state === 'expired' || item.state === 'within_30')
  const renewalsSoon = renewals.filter((item) => item.state === 'within_90')
  const highServices = services.filter((item) => item.criticality === 'high' || item.criticality === 'critical')
  const networkByType = networkObjects.reduce<Record<string, number>>((acc, item) => ({ ...acc, [item.networkType]: (acc[item.networkType] ?? 0) + 1 }), {})

  const nodes: Record<MapNodeId, MapNode> = {
    capture: { id: 'capture', label: 'Capture', count: captures.length, unit: 'open notes', target: 'capture-inbox', facts: [captures.length ? 'Raw notes waiting to become records' : 'Nothing waiting to be triaged'] },
    sites: { id: 'sites', label: 'Sites', count: sites.length, unit: 'sites', target: 'sites', facts: [plural(sites.filter((item) => item.address?.trim() && item.address !== 'N/A').length, 'site') + ' with an address'] },
    locations: { id: 'locations', label: 'Locations', count: locations.length, unit: 'locations', target: 'sites', facts: [`${locationsWithSite.length} of ${locations.length} placed in a site`, `${locations.filter((item) => assets.some((asset) => asset.locationId === item.id)).length} hold assets`] },
    assets: { id: 'assets', label: 'Assets', count: assets.length, unit: 'assets', target: 'assets', facts: [`${assets.filter((item) => item.status === 'in_use').length} in use`, `${assetsWithLocation.length} of ${assets.length} placed in a location`] },
    services: { id: 'services', label: 'Services', count: services.length, unit: 'services', target: 'services', facts: [`${highServices.length} high or critical`, `${servicesWithAssets.size} of ${services.length} run on documented assets`] },
    procedures: { id: 'procedures', label: 'Procedures', count: procedures.length, unit: 'runbooks', target: 'procedures', facts: [`${proceduresWithService.size} of ${procedures.length} linked to a service`] },
    network: { id: 'network', label: 'Network', count: networkObjects.length + racks.length, unit: 'records and racks', target: 'network', facts: [Object.entries(networkByType).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([type, count]) => `${count} ${type.replace(/_/g, ' ')}`).join(' · ') || 'No network records', `${racks.length} racks · ${ipRecords.length} IP registry entries`] },
    commercial: { id: 'commercial', label: 'Vendors', count: vendors.length + licenses.length + contracts.length, unit: 'vendors, licences, contracts', target: 'vendors-renewals', facts: [`${vendors.length} vendors · ${licenses.length} licences · ${contracts.length} contracts`, `${renewalsActionable.length} due within 30 days · ${renewalsSoon.length} within 90`] },
    knownIssues: { id: 'knownIssues', label: 'Known issues', count: knownIssues.length, unit: 'issues', target: 'known-issues', facts: [`${openIssues.length} not resolved`, `${issuesLinked.length} of ${knownIssues.length} linked to the chain`] },
  }

  const edges: MapEdge[] = [
    { kind: 'intake', from: 'capture', to: 'sites', links: captures.length, covered: captures.length, total: captures.length, label: 'notes to triage into records' },
    { kind: 'link', from: 'sites', to: 'locations', links: locationsWithSite.length, covered: locationsWithSite.length, total: locations.length, label: 'locations placed in a site' },
    { kind: 'link', from: 'locations', to: 'assets', links: assetsWithLocation.length, covered: assetsWithLocation.length, total: assets.length, label: 'assets placed in a location' },
    { kind: 'link', from: 'assets', to: 'services', links: serviceAssetPairs.length, covered: servicesWithAssets.size, total: services.length, label: 'asset-to-service links' },
    { kind: 'link', from: 'services', to: 'procedures', links: serviceProcedurePairs.length, covered: proceduresWithService.size, total: procedures.length, label: 'runbook links' },
    { kind: 'link', from: 'assets', to: 'network', links: networkAssetLinks.length, covered: networkWithAssets.length, total: networkObjects.length + racks.length, label: 'network-to-asset links' },
    { kind: 'link', from: 'services', to: 'commercial', links: commercialServiceLinks.length, covered: commercialWithServices.length, total: vendors.length + licenses.length + contracts.length, label: 'commercial records tied to services' },
    { kind: 'link', from: 'procedures', to: 'knownIssues', links: issueLinks.length, covered: issuesLinked.length, total: knownIssues.length, label: 'issue links into the chain' },
  ]

  return { nodes, edges, lenses: buildLenses(data, attention, captures) }
}

const missingTypeNode: Record<string, MapNodeId> = {
  Asset: 'assets', Service: 'services', Procedure: 'procedures', Site: 'sites', Location: 'locations',
  Vendor: 'commercial', License: 'commercial', Contract: 'commercial', Network: 'network', Rack: 'network',
}

function buildLenses(data: LocalFirstData, attention: AttentionModel, captures: LocalFirstData['captureNotes']): Lens[] {
  const nodeOfEntity = new Map<string, MapNodeId>()
  const typeOfEntity = new Map<string, ObjectFocus['objectType']>()
  const register = (items: { id: string }[] | undefined, node: MapNodeId | null, type: ObjectFocus['objectType']) => (items ?? []).forEach((item) => {
    if (node) nodeOfEntity.set(item.id, node)
    typeOfEntity.set(item.id, type)
  })
  register(data.sites, 'sites', 'Site')
  register(data.locations, 'locations', 'Location')
  register(data.assets, 'assets', 'Asset')
  register(data.services, 'services', 'Service')
  register(data.procedures, 'procedures', 'Procedure')
  register(data.knownIssues, 'knownIssues', 'Known Issue')
  register(data.networkObjects, 'network', 'Network')
  register(data.racks, 'network', 'Rack')
  register(data.vendors, 'commercial', 'Vendor')
  register(data.licenses, 'commercial', 'License')
  register(data.contracts, 'commercial', 'Contract')
  register(data.users, null, 'User')
  const focusFor = (objectId: string, objectType?: string): ObjectFocus | undefined => {
    const type = (objectType as ObjectFocus['objectType'] | undefined) ?? typeOfEntity.get(objectId)
    return type ? { objectType: type, objectId } : undefined
  }

  // Lenses list exactly the findings the attention lanes counted (same snapshot, no rebuild).
  const { missing, reviewIssues: review, networkGaps: network } = attention.inputs
  const renewals = attention.inputs.renewals.filter((item) => item.state === 'expired' || item.state === 'within_30')

  const lens = (id: LensId, label: string, items: LensItem[]): Lens => {
    const lane = attention.lanes.find((item) => item.id === (id as AttentionLaneId))
    const perNode: Lens['perNode'] = {}
    for (const item of items) perNode[item.node] = (perNode[item.node] ?? 0) + 1
    return { id, label, count: items.length, perNode, items, target: lane?.target ?? 'missing-info' }
  }

  return [
    lens('review', 'Review', review.map((item) => ({ id: item.entityId, node: nodeOfEntity.get(item.entityId) ?? 'elsewhere', title: item.entityName, detail: item.summary, focus: focusFor(item.entityId) }))),
    lens('documentation', 'Missing info', missing.map((item) => ({ id: item.id, node: missingTypeNode[item.objectType] ?? 'elsewhere', title: item.objectName, detail: `Missing ${item.field.toLowerCase()}`, focus: focusFor(item.objectId, item.objectType) }))),
    lens('network', 'Network', network.map((item) => ({ id: item.id, node: 'network' as const, title: item.objectName, detail: `Missing ${item.field.toLowerCase()}`, focus: focusFor(item.objectId, item.objectType) }))),
    lens('renewals', 'Renewals', renewals.map((item) => ({ id: item.id, node: 'commercial' as const, title: item.objectName, detail: `${item.vendorName} · ${item.label}`, focus: focusFor(item.objectId, item.objectType) }))),
    lens('capture', 'Capture', (captures ?? []).map((note) => ({ id: note.id, node: 'capture' as const, title: note.title?.trim() || note.rawText?.trim().slice(0, 60) || 'Untitled note', detail: note.status.replace(/_/g, ' '), focus: { objectType: 'Capture Note' as const, objectId: note.id } }))),
  ]
}
