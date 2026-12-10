import type { LocalFirstData } from '../types/dataContracts'
import { linkedObjectExists } from './attachments'
import { sanitizeCaptureLinkedObjectIds } from './capture'

export function sanitizeRelations(data: LocalFirstData): LocalFirstData {
  const sameWorkspace = (workspaceId: string, ids: string[], items: { id: string; workspaceId: string }[]) =>
    ids.filter((id) => items.some((item) => item.id === id && item.workspaceId === workspaceId))

  return {
    ...data,
    sites: data.sites.map((site) => ({
      ...site,
      assetIds: sameWorkspace(site.workspaceId, site.assetIds ?? [], data.assets),
      serviceIds: sameWorkspace(site.workspaceId, site.serviceIds ?? [], data.services),
    })),
    locations: data.locations
      .filter((location) => data.sites.some((site) => site.id === location.siteId && site.workspaceId === location.workspaceId))
      .map((location) => ({
        ...location,
        assetIds: sameWorkspace(location.workspaceId, location.assetIds ?? [], data.assets),
        serviceIds: sameWorkspace(location.workspaceId, location.serviceIds ?? [], data.services),
        knownIssueIds: sameWorkspace(location.workspaceId, location.knownIssueIds ?? [], data.knownIssues),
        procedureIds: sameWorkspace(location.workspaceId, location.procedureIds ?? [], data.procedures),
      })),
    users: data.users.map((user) => ({
      ...user,
      assetIds: sameWorkspace(user.workspaceId, user.assetIds ?? [], data.assets),
      serviceIds: sameWorkspace(user.workspaceId, user.serviceIds ?? [], data.services),
    })),
    assets: data.assets.map((asset) => ({
      ...asset,
      siteId: data.sites.some((site) => site.id === asset.siteId && site.workspaceId === asset.workspaceId) ? asset.siteId : '',
      locationId: data.locations.some((location) => location.id === asset.locationId && location.workspaceId === asset.workspaceId) ? asset.locationId : '',
      serviceIds: sameWorkspace(asset.workspaceId, asset.serviceIds ?? [], data.services),
      procedureIds: sameWorkspace(asset.workspaceId, asset.procedureIds ?? [], data.procedures),
      knownIssueIds: sameWorkspace(asset.workspaceId, asset.knownIssueIds ?? [], data.knownIssues),
    })),
    services: data.services.map((service) => ({
      ...service,
      assetIds: sameWorkspace(service.workspaceId, service.assetIds ?? [], data.assets),
      procedureIds: sameWorkspace(service.workspaceId, service.procedureIds ?? [], data.procedures),
      knownIssueIds: sameWorkspace(service.workspaceId, service.knownIssueIds ?? [], data.knownIssues),
    })),
    procedures: data.procedures.map((procedure) => ({
      ...procedure,
      relatedAssetIds: sameWorkspace(procedure.workspaceId, procedure.relatedAssetIds ?? [], data.assets),
      relatedServiceIds: sameWorkspace(procedure.workspaceId, procedure.relatedServiceIds ?? [], data.services),
    })),
    procedureRuns: data.procedureRuns.filter((run) =>
      data.procedures.some((procedure) => procedure.id === run.procedureId && procedure.workspaceId === run.workspaceId),
    ),
    commandSnippets: data.commandSnippets.map((snippet) => ({
      ...snippet,
      relatedProcedureIds: sameWorkspace(snippet.workspaceId, snippet.relatedProcedureIds ?? [], data.procedures),
      relatedServiceIds: sameWorkspace(snippet.workspaceId, snippet.relatedServiceIds ?? [], data.services),
    })),
    knownIssues: data.knownIssues.map((issue) => ({
      ...issue,
      linkedObjectIds: (issue.linkedObjectIds ?? []).filter((id) =>
        data.assets.some((asset) => asset.id === id && asset.workspaceId === issue.workspaceId)
        || data.services.some((service) => service.id === id && service.workspaceId === issue.workspaceId)
        || data.procedures.some((procedure) => procedure.id === id && procedure.workspaceId === issue.workspaceId)
        || data.locations.some((location) => location.id === id && location.workspaceId === issue.workspaceId),
      ),
      procedureIds: sameWorkspace(issue.workspaceId, issue.procedureIds ?? [], data.procedures),
    })),
    vendors: data.vendors.map((vendor) => ({
      ...vendor,
      linkedAssetIds: sameWorkspace(vendor.workspaceId, vendor.linkedAssetIds ?? [], data.assets),
      linkedServiceIds: sameWorkspace(vendor.workspaceId, vendor.linkedServiceIds ?? [], data.services),
      linkedContractIds: sameWorkspace(vendor.workspaceId, vendor.linkedContractIds ?? [], data.contracts),
    })),
    licenses: data.licenses.map((license) => ({
      ...license,
      vendorId: data.vendors.some((vendor) => vendor.id === license.vendorId && vendor.workspaceId === license.workspaceId) ? license.vendorId : '',
      seatCount: Number(license.seatCount ?? 0),
      assignedUserIds: sameWorkspace(license.workspaceId, license.assignedUserIds ?? [], data.users),
      linkedAssetIds: sameWorkspace(license.workspaceId, license.linkedAssetIds ?? [], data.assets),
      linkedServiceIds: sameWorkspace(license.workspaceId, license.linkedServiceIds ?? [], data.services),
    })),
    contracts: data.contracts.map((contract) => ({
      ...contract,
      vendorId: data.vendors.some((vendor) => vendor.id === contract.vendorId && vendor.workspaceId === contract.workspaceId) ? contract.vendorId : '',
      documentAttachmentIds: sameWorkspace(contract.workspaceId, contract.documentAttachmentIds ?? [], data.attachments),
      linkedAssetIds: sameWorkspace(contract.workspaceId, contract.linkedAssetIds ?? [], data.assets),
      linkedServiceIds: sameWorkspace(contract.workspaceId, contract.linkedServiceIds ?? [], data.services),
    })),
    networkObjects: data.networkObjects.map((item) => ({
      ...item,
      siteId: item.siteId ? sameWorkspace(item.workspaceId, [item.siteId], data.sites)[0] ?? '' : '',
      locationId: item.locationId ? sameWorkspace(item.workspaceId, [item.locationId], data.locations)[0] ?? '' : '',
      parentNetworkObjectId: item.parentNetworkObjectId ? sameWorkspace(item.workspaceId, [item.parentNetworkObjectId], data.networkObjects).filter((id) => id !== item.id)[0] ?? '' : '',
      linkedAssetIds: sameWorkspace(item.workspaceId, item.linkedAssetIds ?? [], data.assets),
      linkedServiceIds: sameWorkspace(item.workspaceId, item.linkedServiceIds ?? [], data.services),
      linkedLocationIds: sameWorkspace(item.workspaceId, item.linkedLocationIds ?? [], data.locations),
      linkedVendorIds: sameWorkspace(item.workspaceId, item.linkedVendorIds ?? [], data.vendors),
      linkedContractIds: sameWorkspace(item.workspaceId, item.linkedContractIds ?? [], data.contracts),
      linkedKnownIssueIds: sameWorkspace(item.workspaceId, item.linkedKnownIssueIds ?? [], data.knownIssues),
    })),
    ipAddressRecords: data.ipAddressRecords.map((item) => ({
      ...item,
      subnetId: item.subnetId ? sameWorkspace(item.workspaceId, [item.subnetId], data.networkObjects)[0] ?? '' : '',
      linkedAssetId: item.linkedAssetId ? sameWorkspace(item.workspaceId, [item.linkedAssetId], data.assets)[0] ?? '' : '',
      linkedNetworkObjectId: item.linkedNetworkObjectId ? sameWorkspace(item.workspaceId, [item.linkedNetworkObjectId], data.networkObjects)[0] ?? '' : '',
      linkedServiceIds: sameWorkspace(item.workspaceId, item.linkedServiceIds ?? [], data.services),
    })),
    racks: data.racks.map((rack) => ({
      ...rack,
      siteId: rack.siteId ? sameWorkspace(rack.workspaceId, [rack.siteId], data.sites)[0] ?? '' : '',
      locationId: rack.locationId ? sameWorkspace(rack.workspaceId, [rack.locationId], data.locations)[0] ?? '' : '',
    })),
    rackUnits: data.rackUnits
      .filter((unit) => data.racks.some((rack) => rack.id === unit.rackId && rack.workspaceId === unit.workspaceId))
      .map((unit) => ({
        ...unit,
        linkedAssetId: unit.linkedAssetId ? sameWorkspace(unit.workspaceId, [unit.linkedAssetId], data.assets)[0] ?? '' : '',
      })),
    captureNotes: data.captureNotes.map((note) => ({
      ...note,
      linkedObjectIds: sanitizeCaptureLinkedObjectIds(note.linkedObjectIds ?? [], data, note.workspaceId),
    })),
    attachments: data.attachments.filter((attachment) =>
      linkedObjectExists(data, attachment.workspaceId, attachment.linkedObjectType, attachment.linkedObjectId),
    ),
    documentVersions: data.documentVersions.filter((version) =>
      data.documents.some((document) => document.id === version.documentId && document.workspaceId === version.workspaceId),
    ),
  }
}
