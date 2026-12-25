import type { CommandSnippet } from '../types'
import type { InfraData } from '../types/dataContracts'
import { attachmentCategoryLabel } from './attachments'
import { ipAddressRecordsForWorkspace, networkObjectsForWorkspace, racksForWorkspace } from './networkSelectors'
import { networkTypeLabel } from './networkUtils'
import { contractTypeLabel, licenseTypeLabel, vendorTypeLabel } from './vendors'
import { byWorkspace, getLocationName, getSiteName } from './workspaceSelectors'
import { describeLinkedObject, formatAttachmentSize } from './workspaceFormatting'
import type { SearchResult } from './workspaceTypes'

const includes = (value: unknown, query: string) =>
  String(value ?? '').toLowerCase().includes(query.toLowerCase())

/** MAC addresses are written with colons, dashes or dots; all of them find the same device. */
const includesMac = (value: string | undefined, query: string) => {
  const digits = query.replace(/[:.\s-]/g, '')
  return digits.length >= 4 && /^[0-9a-f]+$/i.test(digits) && includes(value?.replace(/[:.\s-]/g, ''), digits)
}

export function searchWorkspace(data: InfraData, workspaceId: string, query: string): SearchResult[] {
  return query.trim() ? matchRecords(data, workspaceId, query.trim()) : []
}

/** Every record search knows about, for searches that only use filters. */
export function listWorkspaceRecords(data: InfraData, workspaceId: string) {
  return matchRecords(data, workspaceId, '')
}

function matchRecords(data: InfraData, workspaceId: string, q: string): SearchResult[] {
  const assets = byWorkspace(data.assets, workspaceId)
    .filter((asset) =>
      [asset.name, asset.assetTag, asset.serialNumber, asset.ipAddress, asset.macAddress, asset.assetType, asset.brand, asset.model, asset.notes].some((value) => includes(value, q)) || includesMac(asset.macAddress, q),
    )
    .map((asset): SearchResult => ({
      id: asset.id,
      type: 'Asset',
      title: asset.name,
      context: `${asset.assetType} · ${getSiteName(data, asset.siteId)} / ${getLocationName(data, asset.locationId)}`,
      relations: [
        asset.ipAddress && asset.ipAddress !== 'N/A' ? `IP: ${asset.ipAddress}` : '',
        ...asset.serviceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? ''),
        ...asset.knownIssueIds.map((id) => data.knownIssues.find((issue) => issue.id === id)?.title ?? ''),
      ].filter(Boolean),
      qualityScore: asset.qualityScore,
    }))

  const users = byWorkspace(data.users, workspaceId)
    .filter((user) => [user.displayName, user.username, user.email, user.department, user.role, user.supportNotes].some((value) => includes(value, q)))
    .map((user): SearchResult => ({
      id: user.id,
      type: 'User',
      title: user.displayName,
      context: `${user.department} · ${getLocationName(data, user.locationId)}`,
      relations: user.assetIds.concat(user.serviceIds).map((id) => data.assets.find((asset) => asset.id === id)?.name ?? data.services.find((service) => service.id === id)?.name ?? id),
      qualityScore: user.qualityScore,
    }))

  const services = byWorkspace(data.services, workspaceId)
    .filter((service) => [service.name, service.purpose, service.owner, service.escalation, service.escalationOwner, service.escalationEmail, service.escalationPhone, service.escalationHours, service.dependencies.join(' ')].some((value) => includes(value, q)))
    .map((service): SearchResult => ({
      id: service.id,
      type: 'Service',
      title: service.name,
      context: `${service.criticality} criticality · ${service.owner}`,
      relations: service.assetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id),
      qualityScore: service.qualityScore,
    }))

  const procedures = byWorkspace(data.procedures, workspaceId)
    .filter((procedure) => [procedure.title, procedure.category, procedure.purpose, procedure.steps.join(' ')].some((value) => includes(value, q)))
    .map((procedure): SearchResult => ({
      id: procedure.id,
      type: 'Procedure',
      title: procedure.title,
      context: `${procedure.category} · ${procedure.steps.length} steps`,
      relations: procedure.relatedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      qualityScore: procedure.qualityScore,
    }))

  const commandSnippets = byWorkspace(data.commandSnippets ?? [], workspaceId)
    .filter((snippet: CommandSnippet) => [snippet.title, snippet.platform, snippet.riskLevel, snippet.command, snippet.description].some((value) => includes(value, q)))
    .map((snippet: CommandSnippet): SearchResult => ({
      id: snippet.id,
      type: 'Command Snippet',
      title: snippet.title,
      context: `${snippet.platform} - ${snippet.riskLevel} risk - copy only`,
      relations: [
        ...snippet.relatedProcedureIds.map((id) => data.procedures.find((procedure) => procedure.id === id)?.title ?? id),
        ...snippet.relatedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      ],
    }))

  const knownIssues = byWorkspace(data.knownIssues, workspaceId)
    .filter((issue) => [issue.title, issue.symptoms, issue.impact, issue.workaround].some((value) => includes(value, q)))
    .map((issue): SearchResult => ({
      id: issue.id,
      type: 'Known Issue',
      title: issue.title,
      context: `${issue.status.replaceAll('_', ' ')} · last observed ${issue.lastObserved ? new Date(issue.lastObserved).toLocaleDateString() : 'unknown'}`,
      relations: issue.linkedObjectIds.map((id) => describeLinkedObject(data, id)),
    }))

  const sites = byWorkspace(data.sites, workspaceId)
    .filter((site) => [site.name, site.type, site.address, site.primaryContact, site.notes].some((value) => includes(value, q)))
    .map((site): SearchResult => ({
      id: site.id,
      type: 'Site',
      title: site.name,
      context: `${site.type} · ${site.address || 'No address'}`,
      relations: [
        ...data.locations.filter((location) => location.siteId === site.id).map((location) => location.name),
        ...data.assets.filter((asset) => asset.siteId === site.id).map((asset) => asset.name),
      ],
      qualityScore: site.qualityScore,
    }))

  const locations = byWorkspace(data.locations, workspaceId)
    .filter((location) => [location.name, location.type, location.floor, location.room, location.notes].some((value) => includes(value, q)))
    .map((location): SearchResult => ({
      id: location.id,
      type: 'Location',
      title: location.name,
      context: `${location.type} · ${getSiteName(data, location.siteId)}`,
      relations: [
        ...data.assets.filter((asset) => asset.locationId === location.id).map((asset) => asset.name),
        ...(location.serviceIds ?? []).map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      ],
      qualityScore: location.qualityScore,
    }))

  const vendors = byWorkspace(data.vendors ?? [], workspaceId)
    .filter((vendor) => [vendor.name, vendor.vendorType, vendor.website, vendor.supportUrl, vendor.supportEmail, vendor.supportPhone, vendor.supportContactName, vendor.supportContactRole, vendor.supportHours, vendor.escalationPath, vendor.accountReference, vendor.costCenter, vendor.budgetOwner, vendor.billingCycle, vendor.currency, vendor.notes].some((value) => includes(value, q)))
    .map((vendor): SearchResult => ({
      id: vendor.id,
      type: 'Vendor',
      title: vendor.name,
      context: `${vendorTypeLabel(vendor.vendorType)} - ${vendor.supportEmail || vendor.supportPhone || 'No support contact'}`,
      relations: [
        ...vendor.linkedAssetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id),
        ...vendor.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      ],
    }))

  const licenses = byWorkspace(data.licenses ?? [], workspaceId)
    .filter((license) => [license.name, license.productName, license.licenseType, license.portalUrl, license.licenseLocation, license.costCenter, license.budgetOwner, license.billingCycle, license.currency, license.notes].some((value) => includes(value, q)))
    .map((license): SearchResult => ({
      id: license.id,
      type: 'License',
      title: license.name,
      context: `${licenseTypeLabel(license.licenseType)} - renewal ${license.renewalDate || license.expiryDate || 'not scheduled'}`,
      relations: [
        data.vendors?.find((vendor) => vendor.id === license.vendorId)?.name ?? '',
        ...license.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      ].filter(Boolean),
    }))

  const contracts = byWorkspace(data.contracts ?? [], workspaceId)
    .filter((contract) => [contract.name, contract.contractType, contract.supportLevel, contract.slaNotes, contract.contactNotes, contract.escalationContactName, contract.escalationContactEmail, contract.escalationContactPhone, contract.escalationWindow, contract.escalationInstructions, contract.costCenter, contract.budgetOwner, contract.billingCycle, contract.currency, contract.notes].some((value) => includes(value, q)))
    .map((contract): SearchResult => ({
      id: contract.id,
      type: 'Contract',
      title: contract.name,
      context: `${contractTypeLabel(contract.contractType)} - renewal ${contract.renewalDate || contract.endDate || 'not scheduled'}`,
      relations: [
        data.vendors?.find((vendor) => vendor.id === contract.vendorId)?.name ?? '',
        ...contract.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      ].filter(Boolean),
    }))

  const network = networkObjectsForWorkspace(data, workspaceId)
    .filter((item) => [
      item.name,
      item.description,
      item.networkType,
      item.status,
      item.vlanId,
      item.cidr,
      item.gateway,
      item.dnsName,
      item.ipAddress,
      item.macAddress,
      item.portLabel,
      item.notes,
    ].some((value) => includes(value, q)) || includesMac(item.macAddress, q))
    .map((item): SearchResult => ({
      id: item.id,
      type: 'Network',
      title: item.name,
      context: `${networkTypeLabel(item.networkType)} - ${item.status}${item.cidr ? ` - ${item.cidr}` : item.vlanId ? ` - VLAN ${item.vlanId}` : ''}`,
      relations: [
        item.siteId ? getSiteName(data, item.siteId) : '',
        item.locationId ? getLocationName(data, item.locationId) : '',
        ...item.linkedAssetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id),
        ...item.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      ].filter(Boolean),
    }))

  const ipRegistry = ipAddressRecordsForWorkspace(data, workspaceId)
    .filter((item) => [
      item.ipAddress,
      item.status,
      item.notes,
      item.linkedAssetId ? data.assets.find((asset) => asset.id === item.linkedAssetId)?.name : '',
      ...item.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
    ].some((value) => includes(value, q)))
    .map((item): SearchResult => ({
      id: item.id,
      type: 'Network',
      title: item.ipAddress,
      context: `IP registry - ${item.status}`,
      relations: [
        item.linkedAssetId ? data.assets.find((asset) => asset.id === item.linkedAssetId)?.name ?? item.linkedAssetId : '',
        item.linkedNetworkObjectId ? data.networkObjects.find((networkObject) => networkObject.id === item.linkedNetworkObjectId)?.name ?? item.linkedNetworkObjectId : '',
        ...item.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id),
      ].filter(Boolean),
    }))

  const racks = racksForWorkspace(data, workspaceId)
    .filter((rack) => [
      rack.name,
      rack.heightU,
      rack.notes,
      rack.siteId ? getSiteName(data, rack.siteId) : '',
      rack.locationId ? getLocationName(data, rack.locationId) : '',
      ...((data.rackUnits ?? []).filter((unit) => unit.rackId === rack.id).map((unit) => unit.label)),
    ].some((value) => includes(value, q)))
    .map((rack): SearchResult => ({
      id: rack.id,
      type: 'Rack',
      title: rack.name,
      context: `${rack.heightU}U - ${getSiteName(data, rack.siteId)} / ${getLocationName(data, rack.locationId)}`,
      relations: (data.rackUnits ?? [])
        .filter((unit) => unit.rackId === rack.id && !unit.archivedAt)
        .map((unit) => unit.linkedAssetId ? data.assets.find((asset) => asset.id === unit.linkedAssetId)?.name ?? unit.label : unit.label)
        .filter(Boolean),
    }))

  const captureNotes = byWorkspace(data.captureNotes ?? [], workspaceId)
    .filter((note) => [note.title, note.rawText, note.captureType, note.status].some((value) => includes(value, q)))
    .map((note): SearchResult => ({
      id: note.id,
      type: 'Capture Note',
      title: note.title ? `${note.title}: ${note.rawText.slice(0, 72)}` : note.rawText.slice(0, 72),
      context: `${note.captureType.replaceAll('_', ' ')} - ${note.status}`,
      relations: note.linkedObjectIds.map((id) => describeLinkedObject(data, id)),
    }))

  const attachments = byWorkspace(data.attachments ?? [], workspaceId)
    .filter((attachment) => [attachment.fileName, attachment.fileType, attachment.description, attachment.category].some((value) => includes(value, q)))
    .map((attachment): SearchResult => ({
      id: attachment.id,
      type: 'Attachment',
      title: attachment.fileName,
      context: `${attachmentCategoryLabel(attachment.category)} - ${formatAttachmentSize(attachment.fileSize)}`,
      relations: [describeLinkedObject(data, attachment.linkedObjectId), attachment.description].filter(Boolean),
    }))

  const documents = byWorkspace(data.documents ?? [], workspaceId)
    .filter((document) => [document.title, document.documentType, document.scopeType, document.content].some((value) => includes(value, q)))
    .map((document): SearchResult => ({
      id: document.id,
      type: 'Document',
      title: document.title,
      context: `${document.documentType} - ${document.scopeType} - generated ${document.generatedAt ? new Date(document.generatedAt).toLocaleDateString() : 'unknown'}`,
      relations: document.relatedObjectIds.map((id) => describeLinkedObject(data, id)),
    }))

  return [...assets, ...users, ...services, ...procedures, ...commandSnippets, ...knownIssues, ...sites, ...locations, ...vendors, ...licenses, ...contracts, ...network, ...ipRegistry, ...racks, ...captureNotes, ...documents, ...attachments]
}
