import type { Contract, License, Location, Site, Vendor } from '../types'
import type { InfraData } from '../types/dataContracts'
import { buildContractDocumentStatus, needsRenewalDate } from './vendors'
import { buildNetworkMissingInformation, buildRackMissingInformation } from './networkReports'
import { byWorkspace } from './workspaceSelectors'
import type { MissingInformationItem } from './workspaceTypes'

export function buildMissingInformation(data: InfraData, workspaceId: string): MissingInformationItem[] {
  const sites = byWorkspace(data.sites, workspaceId).flatMap((site) =>
    deriveSiteMissingFields(data, site).map((field) => ({
      id: `${site.id}-${field}`,
      workspaceId,
      severity: (field === 'Address' || field === 'Primary contact' ? 'important' : 'low') as MissingInformationItem['severity'],
      objectId: site.id,
      objectName: site.name,
      objectType: 'Site' as const,
      field,
      impact: `${site.name} handover context is incomplete for field support or site planning.`,
      suggestedAction: `Add ${field.toLowerCase()} to the site overview.`,
    })),
  )

  const locations = byWorkspace(data.locations, workspaceId).flatMap((location) =>
    deriveLocationMissingFields(data, location).map((field) => ({
      id: `${location.id}-${field}`,
      workspaceId,
      severity: (field === 'Site' ? 'important' : 'low') as MissingInformationItem['severity'],
      objectId: location.id,
      objectName: location.name,
      objectType: 'Location' as const,
      field,
      impact: `${location.name} is harder to use during field support without complete physical context.`,
      suggestedAction: `Update ${field.toLowerCase()} for this location.`,
    })),
  )

  const assets = byWorkspace(data.assets, workspaceId).flatMap((asset) =>
    asset.missingFields.map((field) => ({
      id: `${asset.id}-${field}`,
      workspaceId,
      severity: (field.toLowerCase().includes('restore') || asset.assetType.toLowerCase().includes('firewall') ? 'critical' : 'important') as MissingInformationItem['severity'],
      objectId: asset.id,
      objectName: asset.name,
      objectType: 'Asset' as const,
      field,
      impact: `${asset.name} support context is incomplete for handover or escalation.`,
      suggestedAction: `Add ${field.toLowerCase()} to the asset overview.`,
    })),
  )

  const services = byWorkspace(data.services, workspaceId).flatMap((service) =>
    service.missingFields.map((field) => ({
      id: `${service.id}-${field}`,
      workspaceId,
      severity: (service.criticality === 'critical' ? 'critical' : 'important') as MissingInformationItem['severity'],
      objectId: service.id,
      objectName: service.name,
      objectType: 'Service' as const,
      field,
      impact: `${service.name} recovery or support confidence is unclear.`,
      suggestedAction: `Document ${field.toLowerCase()} and link the related procedure.`,
    })),
  )

  const procedures = byWorkspace(data.procedures, workspaceId).flatMap((procedure) =>
    procedure.missingFields.map((field) => ({
      id: `${procedure.id}-${field}`,
      workspaceId,
      severity: 'low' as const,
      objectId: procedure.id,
      objectName: procedure.title,
      objectType: 'Procedure' as const,
      field,
      impact: 'Procedure may be harder to execute consistently during support handover.',
      suggestedAction: `Update the procedure with ${field.toLowerCase()}.`,
    })),
  )

  const vendors = byWorkspace(data.vendors ?? [], workspaceId).flatMap((vendor) =>
    deriveVendorMissingFields(vendor).map((field) => ({
      id: `${vendor.id}-${field}`,
      workspaceId,
      severity: (field === 'Support contact' ? 'important' : 'low') as MissingInformationItem['severity'],
      objectId: vendor.id,
      objectName: vendor.name,
      objectType: 'Vendor' as const,
      field,
      impact: `${vendor.name} escalation context is incomplete for vendor handover or outage support.`,
      suggestedAction: `Add ${field.toLowerCase()} without storing secrets or license keys.`,
    })),
  )

  const licenses = byWorkspace(data.licenses ?? [], workspaceId).flatMap((license) =>
    deriveLicenseMissingFields(license).map((field) => ({
      id: `${license.id}-${field}`,
      workspaceId,
      severity: (field === 'Renewal or expiry date' ? 'important' : 'low') as MissingInformationItem['severity'],
      objectId: license.id,
      objectName: license.name,
      objectType: 'License' as const,
      field,
      impact: `${license.name} may be hard to renew, reconcile or assign without this metadata.`,
      suggestedAction: `Document ${field.toLowerCase()} as metadata only. Do not paste license keys.`,
    })),
  )

  const contracts = byWorkspace(data.contracts ?? [], workspaceId).flatMap((contract) =>
    deriveContractMissingFields(data, contract).map((field) => ({
      id: `${contract.id}-${field}`,
      workspaceId,
      severity: (field === 'Contract dates' ? 'important' : 'low') as MissingInformationItem['severity'],
      objectId: contract.id,
      objectName: contract.name,
      objectType: 'Contract' as const,
      field,
      impact: `${contract.name} support terms or renewal planning may be unclear during handover.`,
      suggestedAction: `Update ${field.toLowerCase()} and link the relevant services or assets.`,
    })),
  )

  const network = buildNetworkMissingInformation(data, workspaceId)
  const racks = buildRackMissingInformation(data, workspaceId)

  return [...services, ...assets, ...network, ...racks, ...vendors, ...licenses, ...contracts, ...sites, ...locations, ...procedures]
}

type PlacementIndex = {
  assetsBySite: Map<string, string[]>
  assetsByLocation: Map<string, string[]>
  /** Assets that at least one live service runs on. */
  assetsWithService: Set<string>
}

// One pass over assets and services per data snapshot instead of one per site and location.
const placementIndexes = new WeakMap<object, PlacementIndex>()

function placementIndex(data: InfraData): PlacementIndex {
  const cached = placementIndexes.get(data)
  if (cached) return cached
  const assetsBySite = new Map<string, string[]>()
  const assetsByLocation = new Map<string, string[]>()
  for (const asset of data.assets) {
    if (asset.archivedAt) continue
    if (asset.siteId) pushTo(assetsBySite, asset.siteId, asset.id)
    if (asset.locationId) pushTo(assetsByLocation, asset.locationId, asset.id)
  }
  const assetsWithService = new Set<string>()
  for (const service of data.services) {
    if (service.archivedAt) continue
    for (const assetId of service.assetIds ?? []) assetsWithService.add(assetId)
  }
  const index = { assetsBySite, assetsByLocation, assetsWithService }
  placementIndexes.set(data, index)
  return index
}

function pushTo(map: Map<string, string[]>, key: string, value: string) {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

function linkedCoverage(index: PlacementIndex, ownAssetIds: string[] | undefined, placedAssetIds: string[] | undefined, ownServiceIds: string[] | undefined) {
  const assetIds = [...(ownAssetIds ?? []), ...(placedAssetIds ?? [])]
  return {
    hasAssets: assetIds.length > 0,
    hasServices: Boolean(ownServiceIds?.length) || assetIds.some((id) => index.assetsWithService.has(id)),
  }
}

function deriveSiteMissingFields(data: InfraData, site: Site) {
  const index = placementIndex(data)
  const { hasAssets, hasServices } = linkedCoverage(index, site.assetIds, index.assetsBySite.get(site.id), site.serviceIds)
  return [
    !site.address?.trim() || site.address === 'N/A' ? 'Address' : '',
    !site.primaryContact?.trim() ? 'Primary contact' : '',
    !site.notes?.trim() ? 'Notes' : '',
    !hasAssets ? 'Linked assets' : '',
    !hasServices ? 'Linked services' : '',
  ].filter(Boolean)
}

function deriveLocationMissingFields(data: InfraData, location: Location) {
  const index = placementIndex(data)
  const { hasAssets, hasServices } = linkedCoverage(index, location.assetIds, index.assetsByLocation.get(location.id), location.serviceIds)
  return [
    !location.siteId ? 'Site' : '',
    !location.type?.trim() ? 'Type' : '',
    !hasAssets && !hasServices ? 'Linked assets or services' : '',
    !location.notes?.trim() ? 'Notes' : '',
  ].filter(Boolean)
}

function deriveVendorMissingFields(vendor: Vendor) {
  return [
    !vendor.supportEmail?.trim() && !vendor.supportPhone?.trim() && !vendor.supportUrl?.trim() ? 'Support contact' : '',
    !vendor.accountReference?.trim() ? 'Account reference' : '',
    !vendor.credentialLocation?.trim() ? 'Credential location reference' : '',
    !vendor.linkedAssetIds.length && !vendor.linkedServiceIds.length ? 'Linked assets or services' : '',
    !vendor.notes?.trim() ? 'Notes' : '',
  ].filter(Boolean)
}

function deriveLicenseMissingFields(license: License) {
  return [
    !license.vendorId ? 'Vendor' : '',
    !license.productName?.trim() ? 'Product name' : '',
    needsRenewalDate(license) && !license.renewalDate?.trim() && !license.expiryDate?.trim() ? 'Renewal or expiry date' : '',
    !license.assignedUserIds.length && !license.linkedAssetIds.length && !license.linkedServiceIds.length ? 'License scope' : '',
    !license.licenseLocation?.trim() ? 'License location reference' : '',
  ].filter(Boolean)
}

function deriveContractMissingFields(data: InfraData, contract: Contract) {
  const documentStatus = buildContractDocumentStatus(contract, data)
  return [
    !contract.vendorId ? 'Vendor' : '',
    !contract.startDate?.trim() || !contract.endDate?.trim() ? 'Contract dates' : '',
    !contract.renewalDate?.trim() ? 'Renewal date' : '',
    !contract.supportLevel?.trim() ? 'Support level' : '',
    !documentStatus.linkedDocumentCount ? 'Contract document' : '',
    documentStatus.isExpiring && !documentStatus.linkedDocumentCount ? 'Expiring contract document' : '',
    !contract.linkedAssetIds.length && !contract.linkedServiceIds.length ? 'Linked assets or services' : '',
  ].filter(Boolean)
}
