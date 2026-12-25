import type { Asset, Location, Procedure, Service, Site, User } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { syncPlainProcedureSteps } from './procedures'

export function normalizeAssetQuality(asset: Asset): Asset {
  const missingFields = deriveAssetMissingFields(asset)
  return {
    ...asset,
    missingFields,
    qualityScore: scoreFromMissing(9, missingFields.length),
  }
}

/** People had a stored score that never changed; derive it from the same kind of field checks as other records. */
export function normalizeUserQuality(user: User): User {
  const missing = [
    !user.email?.trim(),
    !user.role?.trim(),
    !user.department?.trim(),
    !user.siteId && !user.locationId,
    !(user.assetIds?.length || user.serviceIds?.length),
    !user.accessNotes?.trim(),
    !user.supportNotes?.trim(),
  ].filter(Boolean).length
  return { ...user, qualityScore: scoreFromMissing(7, missing) }
}

export type PlacementIndex = {
  assets: Map<string, Asset>
  assetsBySite: Map<string, string[]>
  assetsByLocation: Map<string, string[]>
  servicesByAsset: Map<string, string[]>
}

export function buildPlacementIndex(data: LocalFirstData): PlacementIndex {
  const index: PlacementIndex = { assets: new Map(), assetsBySite: new Map(), assetsByLocation: new Map(), servicesByAsset: new Map() }
  const add = (map: Map<string, string[]>, key: string, id: string) => {
    const ids = map.get(key)
    if (ids) ids.push(id)
    else map.set(key, [id])
  }
  for (const asset of data.assets) {
    index.assets.set(asset.id, asset)
    if (asset.archivedAt) continue
    if (asset.siteId) add(index.assetsBySite, asset.siteId, asset.id)
    if (asset.locationId) add(index.assetsByLocation, asset.locationId, asset.id)
  }
  for (const service of data.services) {
    if (service.archivedAt) continue
    for (const assetId of service.assetIds ?? []) add(index.servicesByAsset, assetId, service.id)
  }
  return index
}

/**
 * Where an asset is recorded on the asset itself, that place wins, so a moved
 * asset leaves its old site. What is only here because of an asset is
 * remembered as derived; the rest was linked by hand and stays.
 */
function placeRecords(
  place: { assetIds?: string[]; derivedAssetIds?: string[]; serviceIds?: string[]; derivedServiceIds?: string[] },
  placedAssetIds: string[],
  field: 'siteId' | 'locationId',
  index: PlacementIndex,
) {
  const previouslyPlaced = new Set(place.derivedAssetIds)
  const assetIds = uniqueIds([
    ...(place.assetIds ?? []).filter((id) => !previouslyPlaced.has(id) && !index.assets.get(id)?.[field]),
    ...placedAssetIds,
  ])
  const viaAssets = uniqueIds(assetIds.flatMap((id) => index.servicesByAsset.get(id) ?? []))
  const previouslyDerived = new Set(place.derivedServiceIds)
  const linkedByHand = (place.serviceIds ?? []).filter((id) => !previouslyDerived.has(id))
  const byHand = new Set(linkedByHand)
  return {
    assetIds,
    derivedAssetIds: placedAssetIds,
    serviceIds: uniqueIds([...linkedByHand, ...viaAssets]),
    derivedServiceIds: viaAssets.filter((id) => !byHand.has(id)),
  }
}

export function normalizeSiteQuality(site: Site, index: PlacementIndex): Site {
  const placed = placeRecords(site, index.assetsBySite.get(site.id) ?? [], 'siteId', index)
  const missingFields = [
    !site.address?.trim() || site.address === 'N/A' ? 'Address' : '',
    !site.primaryContact?.trim() ? 'Primary contact' : '',
    !site.notes?.trim() ? 'Notes' : '',
    !placed.assetIds.length ? 'Linked assets' : '',
    !placed.serviceIds.length ? 'Linked services' : '',
  ].filter(Boolean)
  return { ...site, ...placed, missingFields, qualityScore: scoreFromMissing(6, missingFields.length) }
}

export function normalizeLocationQuality(location: Location, index: PlacementIndex): Location {
  const placed = placeRecords(location, index.assetsByLocation.get(location.id) ?? [], 'locationId', index)
  const missingFields = [
    !location.siteId ? 'Site' : '',
    !location.type?.trim() ? 'Type' : '',
    !placed.assetIds.length && !placed.serviceIds.length ? 'Linked assets or services' : '',
    !location.notes?.trim() ? 'Notes' : '',
  ].filter(Boolean)
  return { ...location, ...placed, missingFields, qualityScore: scoreFromMissing(5, missingFields.length) }
}

export function normalizeServiceQuality(service: Service): Service {
  const dependencies = service.dependencies ?? []
  const assetIds = service.assetIds ?? []
  const procedureIds = service.procedureIds ?? []
  const missingFields = [
    !service.owner?.trim() ? 'Service owner' : '',
    !dependencies.length ? 'Dependencies' : '',
    !assetIds.length ? 'Related assets' : '',
    !procedureIds.length ? 'Support procedure' : '',
  ].filter(Boolean)
  return { ...service, dependencies, assetIds, procedureIds, knownIssueIds: service.knownIssueIds ?? [], missingFields, qualityScore: scoreFromMissing(7, missingFields.length) }
}

export function normalizeProcedureQuality(procedure: Procedure): Procedure {
  const normalized = syncPlainProcedureSteps({ ...procedure, requirements: procedure.requirements ?? [], steps: procedure.steps ?? [] })
  const requirements = normalized.requirements ?? []
  const steps = normalized.steps ?? []
  const missingFields = [
    !requirements.length ? 'Requirements' : '',
    steps.length < 2 ? 'Detailed steps' : '',
    !procedure.verification?.trim() ? 'Verification' : '',
    !procedure.escalation?.trim() ? 'Escalation path' : '',
  ].filter(Boolean)
  return { ...normalized, requirements, steps, relatedAssetIds: procedure.relatedAssetIds ?? [], relatedServiceIds: procedure.relatedServiceIds ?? [], missingFields, qualityScore: scoreFromMissing(7, missingFields.length) }
}

export function averageQualityByWorkspace(data: LocalFirstData) {
  const totals = new Map<string, { sum: number; count: number }>()
  for (const item of [...data.assets, ...data.services, ...data.procedures]) {
    if (item.archivedAt) continue
    const total = totals.get(item.workspaceId) ?? { sum: 0, count: 0 }
    totals.set(item.workspaceId, { sum: total.sum + item.qualityScore, count: total.count + 1 })
  }
  return new Map([...totals].map(([id, { sum, count }]) => [id, Math.round(sum / count)]))
}

export function deriveAssetMissingFields(asset: Asset) {
  return [
    !asset.siteId ? 'Site' : '',
    !asset.locationId ? 'Location' : '',
    !asset.brand?.trim() || !asset.model?.trim() ? 'Brand and model' : '',
    !asset.serialNumber?.trim() ? 'Serial number' : '',
    !asset.assetTag?.trim() ? 'Asset tag' : '',
    !asset.ipAddress?.trim() ? 'Network address' : '',
    !asset.serviceIds.length ? 'Linked service' : '',
    !asset.procedureIds.length ? 'Support procedure' : '',
    !asset.notes?.trim() ? 'Support notes' : '',
  ].filter(Boolean)
}

function scoreFromMissing(requiredCount: number, missingCount: number) {
  return Math.max(0, Math.round(((requiredCount - missingCount) / requiredCount) * 100))
}

function uniqueIds(ids: string[]) {
  return [...new Set(ids.filter(Boolean))]
}
