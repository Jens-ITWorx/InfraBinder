import type { IpAddressRecord, NetworkObject, Rack, RackUnit } from '../types'
import type { NetworkData, IpAddressValidationResult, NetworkValidationResult, RackUnitValidationResult, RackValidationResult } from './networkTypes'
import { networkObjectTypes } from './networkTypes'
import { ipAddressRecordsForWorkspace, rackUnitRecordsForWorkspace, racksForWorkspace } from './networkSelectors'
import { addSecretErrors, forbiddenTextPattern, ipv4Pattern, macPattern, sameText, scopedIds } from './networkUtils'

export function validateNetworkObjectDraft(
  draft: Partial<NetworkObject>,
  data: NetworkData,
  workspaceId: string,
): NetworkValidationResult {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  const networkType = draft.networkType ?? 'other'

  if (!draft.name?.trim()) errors.name = 'Network object name is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (!networkObjectTypes.includes(networkType)) errors.networkType = 'Choose a supported network object type.'

  if (draft.siteId && !data.sites.some((site) => site.id === draft.siteId && site.workspaceId === workspaceId && !site.archivedAt)) {
    errors.siteId = 'Site must belong to the active workspace.'
  }
  if (draft.locationId && !data.locations.some((location) => location.id === draft.locationId && location.workspaceId === workspaceId && !location.archivedAt)) {
    errors.locationId = 'Location must belong to the active workspace.'
  }
  if (draft.cidr?.trim() && !validateCidr(draft.cidr)) errors.cidr = 'Enter a valid IPv4 CIDR range.'
  if (draft.gateway?.trim() && !validateIpv4(draft.gateway)) errors.gateway = 'Enter a valid IPv4 gateway.'
  if (draft.ipAddress?.trim() && !validateIpv4(draft.ipAddress)) errors.ipAddress = 'Enter a valid IPv4 address.'
  if (draft.vlanId !== undefined && draft.vlanId !== null && !validateVlanId(draft.vlanId)) errors.vlanId = 'VLAN ID must be 1-4094.'
  if (draft.macAddress?.trim() && !validateMacAddress(draft.macAddress)) errors.macAddress = 'Enter a valid MAC address.'

  addSecretErrors(errors, {
    name: draft.name,
    description: draft.description,
    dnsName: draft.dnsName,
    notes: draft.notes,
  })

  const scopedNetwork = (data.networkObjects ?? []).filter((item) => item.workspaceId === workspaceId && !item.archivedAt && item.id !== draft.id)
  if (networkType === 'vlan' && draft.vlanId && scopedNetwork.some((item) => item.networkType === 'vlan' && item.vlanId === draft.vlanId)) {
    warnings.vlanId = 'This VLAN ID is already documented in this workspace.'
  }
  if (networkType === 'subnet' && draft.cidr?.trim() && scopedNetwork.some((item) => item.networkType === 'subnet' && sameText(item.cidr, draft.cidr))) {
    warnings.cidr = 'This subnet CIDR is already documented in this workspace.'
  }
  if (networkType === 'switch_port' && draft.parentNetworkObjectId && draft.portLabel?.trim()) {
    const duplicatePort = scopedNetwork.some((item) =>
      item.networkType === 'switch_port'
      && item.parentNetworkObjectId === draft.parentNetworkObjectId
      && sameText(item.portLabel, draft.portLabel),
    )
    if (duplicatePort) warnings.portLabel = 'This switch port label is already documented for the selected switch.'
  }
  if (networkType === 'ssid' && draft.name?.trim()) {
    const duplicateSsid = scopedNetwork.some((item) =>
      item.networkType === 'ssid'
      && sameText(item.name, draft.name)
      && (!draft.siteId || item.siteId === draft.siteId),
    )
    if (duplicateSsid) warnings.name = 'This SSID is already documented in this workspace or site.'
  }

  return {
    value: sanitizeNetworkRelations({ ...draft, workspaceId, networkType }, data, workspaceId),
    errors,
    warnings,
  }
}

export function sanitizeNetworkRelations(
  draft: Partial<NetworkObject>,
  data: NetworkData,
  workspaceId: string,
): Partial<NetworkObject> {
  const scopedParent = (data.networkObjects ?? []).some((item) =>
    item.id === draft.parentNetworkObjectId
    && item.id !== draft.id
    && item.workspaceId === workspaceId
    && !item.archivedAt,
  )
  return {
    ...draft,
    workspaceId,
    siteId: draft.siteId && data.sites.some((site) => site.id === draft.siteId && site.workspaceId === workspaceId && !site.archivedAt) ? draft.siteId : '',
    locationId: draft.locationId && data.locations.some((location) => location.id === draft.locationId && location.workspaceId === workspaceId && !location.archivedAt) ? draft.locationId : '',
    parentNetworkObjectId: scopedParent ? draft.parentNetworkObjectId : '',
    linkedAssetIds: scopedIds(draft.linkedAssetIds, data.assets, workspaceId),
    linkedServiceIds: scopedIds(draft.linkedServiceIds, data.services, workspaceId),
    linkedLocationIds: scopedIds(draft.linkedLocationIds, data.locations, workspaceId),
    linkedVendorIds: scopedIds(draft.linkedVendorIds, data.vendors, workspaceId),
    linkedContractIds: scopedIds(draft.linkedContractIds, data.contracts, workspaceId),
    linkedKnownIssueIds: scopedIds(draft.linkedKnownIssueIds, data.knownIssues, workspaceId),
  }
}

export function validateIpAddressRecordDraft(
  draft: Partial<IpAddressRecord>,
  data: NetworkData,
  workspaceId: string,
): IpAddressValidationResult {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  const ipAddress = draft.ipAddress?.trim() ?? ''
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (!ipAddress) errors.ipAddress = 'IP address is required.'
  else if (!validateIpv4(ipAddress)) errors.ipAddress = 'Enter a valid IPv4 address.'
  if (draft.notes && forbiddenTextPattern.test(draft.notes)) errors.notes = 'Remove password, secret, token or API key terms before saving.'

  const scopedRecords = ipAddressRecordsForWorkspace(data, workspaceId).filter((item) => item.id !== draft.id)
  if (ipAddress && scopedRecords.some((item) => sameText(item.ipAddress, ipAddress))) {
    warnings.ipAddress = 'This IP address is already documented in this workspace.'
  }

  return {
    value: sanitizeIpAddressRecordRelations({
      ...draft,
      workspaceId,
      ipAddress,
      status: draft.status ?? 'unknown',
      linkedServiceIds: draft.linkedServiceIds ?? [],
      notes: draft.notes ?? '',
    }, data, workspaceId),
    errors,
    warnings,
  }
}

export function validateRackDraft(
  draft: Partial<Rack>,
  data: NetworkData,
  workspaceId: string,
): RackValidationResult {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  const heightU = Number(draft.heightU ?? 42)

  if (!draft.name?.trim()) errors.name = 'Rack name is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (!Number.isInteger(heightU) || heightU < 1 || heightU > 60) errors.heightU = 'Rack height must be between 1 and 60 U.'
  if (draft.siteId && !data.sites.some((site) => site.id === draft.siteId && site.workspaceId === workspaceId && !site.archivedAt)) {
    errors.siteId = 'Site must belong to the active workspace.'
  }
  if (draft.locationId && !data.locations.some((location) => location.id === draft.locationId && location.workspaceId === workspaceId && !location.archivedAt)) {
    errors.locationId = 'Location must belong to the active workspace.'
  }
  addSecretErrors(errors, { name: draft.name, notes: draft.notes })

  const duplicate = racksForWorkspace(data, workspaceId).some((rack) =>
    rack.id !== draft.id
    && sameText(rack.name, draft.name)
    && (!draft.locationId || rack.locationId === draft.locationId),
  )
  if (duplicate) warnings.name = 'This rack name is already documented in this workspace or location.'

  return {
    value: {
      ...draft,
      workspaceId,
      siteId: draft.siteId && data.sites.some((site) => site.id === draft.siteId && site.workspaceId === workspaceId && !site.archivedAt) ? draft.siteId : '',
      locationId: draft.locationId && data.locations.some((location) => location.id === draft.locationId && location.workspaceId === workspaceId && !location.archivedAt) ? draft.locationId : '',
      heightU,
      notes: draft.notes ?? '',
      tagIds: draft.tagIds ?? [],
    },
    errors,
    warnings,
  }
}

export function validateRackUnitDraft(
  draft: Partial<RackUnit>,
  data: NetworkData,
  workspaceId: string,
): RackUnitValidationResult {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  const rack = data.racks.find((item) => item.id === draft.rackId && item.workspaceId === workspaceId && !item.archivedAt)
  const unit = Number(draft.unit ?? 0)

  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (!rack) errors.rackId = 'Rack must belong to the active workspace.'
  if (!Number.isInteger(unit) || unit < 1 || unit > (rack?.heightU ?? 60)) errors.unit = `Rack unit must be between 1 and ${rack?.heightU ?? 60}.`
  addSecretErrors(errors, { label: draft.label, notes: draft.notes })

  const duplicate = rackUnitRecordsForWorkspace(data, workspaceId).some((item) =>
    item.id !== draft.id
    && item.rackId === draft.rackId
    && item.unit === unit,
  )
  if (duplicate) warnings.unit = 'This rack unit is already assigned in the selected rack.'

  return {
    value: {
      ...draft,
      workspaceId,
      rackId: rack ? rack.id : '',
      unit,
      linkedAssetId: draft.linkedAssetId && data.assets.some((asset) => asset.id === draft.linkedAssetId && asset.workspaceId === workspaceId && !asset.archivedAt) ? draft.linkedAssetId : '',
      label: draft.label ?? '',
      notes: draft.notes ?? '',
    },
    errors,
    warnings,
  }
}

export function sanitizeIpAddressRecordRelations(
  draft: Partial<IpAddressRecord>,
  data: NetworkData,
  workspaceId: string,
): Partial<IpAddressRecord> {
  return {
    ...draft,
    workspaceId,
    subnetId: draft.subnetId && data.networkObjects.some((item) => item.id === draft.subnetId && item.workspaceId === workspaceId && item.networkType === 'subnet' && !item.archivedAt) ? draft.subnetId : '',
    linkedAssetId: draft.linkedAssetId && data.assets.some((item) => item.id === draft.linkedAssetId && item.workspaceId === workspaceId && !item.archivedAt) ? draft.linkedAssetId : '',
    linkedNetworkObjectId: draft.linkedNetworkObjectId && data.networkObjects.some((item) => item.id === draft.linkedNetworkObjectId && item.workspaceId === workspaceId && !item.archivedAt) ? draft.linkedNetworkObjectId : '',
    linkedServiceIds: scopedIds(draft.linkedServiceIds, data.services, workspaceId),
  }
}

export function validateIpv4(value: string) {
  return ipv4Pattern.test(value.trim())
}

export function validateCidr(value: string) {
  const [ip, prefix] = value.trim().split('/')
  const prefixNumber = Number(prefix)
  return validateIpv4(ip) && Number.isInteger(prefixNumber) && prefixNumber >= 0 && prefixNumber <= 32
}

export function validateVlanId(value: number | string) {
  const numberValue = Number(value)
  return Number.isInteger(numberValue) && numberValue >= 1 && numberValue <= 4094
}

export function validateMacAddress(value: string) {
  return macPattern.test(value.trim())
}
