import type { Location, Site } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { uniqueById } from '../shared/viewHelpers'

export function getSiteDetailRelations(site: Site, data: LocalFirstData) {
  const locations = data.locations.filter((location) => location.siteId === site.id && !location.archivedAt)
  const locationIds = locations.map((location) => location.id)
  const assets = uniqueById([
    ...data.assets.filter((asset) => (asset.siteId === site.id || locationIds.includes(asset.locationId)) && !asset.archivedAt),
    ...data.assets.filter((asset) => (site.assetIds ?? []).includes(asset.id)),
  ])
  const assetIds = assets.map((asset) => asset.id)
  const services = uniqueById([
    ...data.services.filter((service) => service.assetIds.some((id) => assetIds.includes(id)) && !service.archivedAt),
    ...data.services.filter((service) => (site.serviceIds ?? []).includes(service.id)),
  ])
  const serviceIds = services.map((service) => service.id)
  const issues = data.knownIssues.filter((issue) => issue.linkedObjectIds.some((id) => assetIds.includes(id) || locationIds.includes(id) || serviceIds.includes(id)) && !issue.archivedAt)
  const procedures = data.procedures.filter((procedure) =>
    (procedure.relatedAssetIds.some((id) => assetIds.includes(id)) || procedure.relatedServiceIds.some((id) => serviceIds.includes(id))) && !procedure.archivedAt,
  )
  const networkObjects = data.networkObjects.filter((networkObject) =>
    networkObject.workspaceId === site.workspaceId
    && !networkObject.archivedAt
    && (
      networkObject.siteId === site.id
      || networkObject.linkedLocationIds.some((id) => locationIds.includes(id))
      || networkObject.linkedAssetIds.some((id) => assetIds.includes(id))
      || networkObject.linkedServiceIds.some((id) => serviceIds.includes(id))
    ),
  )
  const racks = data.racks.filter((rack) =>
    rack.workspaceId === site.workspaceId
    && !rack.archivedAt
    && (rack.siteId === site.id || locationIds.includes(rack.locationId)),
  )
  return { locations, assets, services, issues, procedures, networkObjects, racks }
}

export function getLocationDetailRelations(location: Location, data: LocalFirstData) {
  const assets = uniqueById([
    ...data.assets.filter((asset) => asset.locationId === location.id && !asset.archivedAt),
    ...data.assets.filter((asset) => (location.assetIds ?? []).includes(asset.id)),
  ])
  const assetIds = assets.map((asset) => asset.id)
  const services = uniqueById([
    ...data.services.filter((service) => service.assetIds.some((id) => assetIds.includes(id)) && !service.archivedAt),
    ...data.services.filter((service) => (location.serviceIds ?? []).includes(service.id)),
  ])
  const serviceIds = services.map((service) => service.id)
  const issues = uniqueById([
    ...data.knownIssues.filter((issue) => issue.linkedObjectIds.some((id) => id === location.id || assetIds.includes(id) || serviceIds.includes(id)) && !issue.archivedAt),
    ...data.knownIssues.filter((issue) => (location.knownIssueIds ?? []).includes(issue.id)),
  ])
  const procedures = uniqueById([
    ...data.procedures.filter((procedure) => (procedure.relatedAssetIds.some((id) => assetIds.includes(id)) || procedure.relatedServiceIds.some((id) => serviceIds.includes(id))) && !procedure.archivedAt),
    ...data.procedures.filter((procedure) => (location.procedureIds ?? []).includes(procedure.id)),
  ])
  const networkObjects = data.networkObjects.filter((networkObject) =>
    networkObject.workspaceId === location.workspaceId
    && !networkObject.archivedAt
    && (
      networkObject.locationId === location.id
      || networkObject.linkedLocationIds.includes(location.id)
      || networkObject.linkedAssetIds.some((id) => assetIds.includes(id))
      || networkObject.linkedServiceIds.some((id) => serviceIds.includes(id))
    ),
  )
  const racks = data.racks.filter((rack) => rack.workspaceId === location.workspaceId && rack.locationId === location.id && !rack.archivedAt)
  return { assets, services, issues, procedures, networkObjects, racks }
}
