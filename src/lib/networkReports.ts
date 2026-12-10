import type { Asset, IpAddressRecord, NetworkObject, NetworkObjectType, Rack, RackUnit } from '../types'
import type { NetworkData, DuplicateVlanItem, NetworkMissingInformationItem, NetworkOverview, PatchPanelMapping, PatchPanelMappingPanel, PatchPanelMappingRow, RackLayout, RackLayoutRack, RackLayoutUnit, RackMissingInformationItem, SubnetUsageReport, SwitchPortMatrix, SwitchPortMatrixRow } from './networkTypes'
import { ipAddressRecordsForWorkspace, networkObjectsForWorkspace, rackUnitRecordsForWorkspace, racksForWorkspace } from './networkSelectors'
import { networkTypeLabel } from './networkUtils'
import { validateCidr, validateIpv4 } from './networkValidation'
import { escapeCsvCell } from './csv'

export function buildNetworkOverview(data: Pick<NetworkData, 'networkObjects'> & { ipAddressRecords?: IpAddressRecord[] }, workspaceId: string): NetworkOverview {
  const items = networkObjectsForWorkspace(data, workspaceId)
  const missing = buildNetworkMissingInformation(data, workspaceId)
  const knownIssueIds = new Set(items.flatMap((item) => item.linkedKnownIssueIds))
  return {
    vlans: countType(items, 'vlan'),
    subnets: countType(items, 'subnet'),
    switches: countType(items, 'switch'),
    documentedPorts: items.filter((item) => item.networkType === 'switch_port' || item.networkType === 'patch_port').length,
    wifi: items.filter((item) => item.networkType === 'access_point' || item.networkType === 'ssid').length,
    firewallsAndInternet: items.filter((item) => item.networkType === 'firewall' || item.networkType === 'internet_line').length,
    dnsDhcp: items.filter((item) => item.networkType === 'dns_zone' || item.networkType === 'dhcp_scope').length,
    knownIssues: knownIssueIds.size,
    missingInfo: missing.length,
    reviewOverdue: items.filter((item) => item.reviewStatus === 'stale').length,
    ipRecords: ipAddressRecordsForWorkspace(data, workspaceId).length,
    ipConflicts: ipAddressRecordsForWorkspace(data, workspaceId).filter((item) => item.status === 'conflict').length,
  }
}

export function buildRackLayout(data: { racks?: Rack[]; rackUnits?: RackUnit[]; sites: NetworkData['sites']; locations: NetworkData['locations']; assets: NetworkData['assets'] }, workspaceId: string): RackLayout {
  const racks = racksForWorkspace(data, workspaceId)
    .map((rack): RackLayoutRack => ({
      ...rack,
      siteName: data.sites.find((site) => site.id === rack.siteId)?.name ?? 'Not linked',
      locationName: data.locations.find((location) => location.id === rack.locationId)?.name ?? 'Not linked',
    }))
    .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: 'base' }))
  const rackIds = new Set(racks.map((rack) => rack.id))
  const units = rackUnitRecordsForWorkspace(data, workspaceId)
    .filter((unit) => rackIds.has(unit.rackId))
    .map((unit): RackLayoutUnit => {
      const rack = racks.find((item) => item.id === unit.rackId)
      const asset = unit.linkedAssetId ? data.assets.find((item) => item.id === unit.linkedAssetId && item.workspaceId === workspaceId && !item.archivedAt) : undefined
      return {
        ...unit,
        rackName: rack?.name ?? 'Unknown rack',
        assetName: asset?.name ?? '',
        assetType: asset?.assetType ?? '',
      }
    })
    .sort((left, right) => left.rackName.localeCompare(right.rackName, undefined, { numeric: true, sensitivity: 'base' }) || right.unit - left.unit)

  return {
    racks,
    units,
    missingRackPositions: buildRackMissingInformation(data, workspaceId),
  }
}

export function buildRackMissingInformation(data: { racks?: Rack[]; rackUnits?: RackUnit[]; assets: NetworkData['assets'] }, workspaceId: string): RackMissingInformationItem[] {
  const activeRackUnits = rackUnitRecordsForWorkspace(data, workspaceId)
  const positionedAssetIds = new Set(activeRackUnits.map((unit) => unit.linkedAssetId).filter(Boolean))
  const rackMountedAssets = (data.assets ?? []).filter((asset) =>
    asset.workspaceId === workspaceId
    && !asset.archivedAt
    && isRackMountedAsset(asset)
    && !positionedAssetIds.has(asset.id),
  )

  return rackMountedAssets.map((asset) => ({
    id: `${asset.id}-rack-position`,
    workspaceId,
    severity: 'important',
    objectId: asset.id,
    objectName: asset.name,
    objectType: 'Rack',
    field: 'Rack position',
    impact: `${asset.name} is likely rack-mounted, but support cannot locate its rack unit from the documentation.`,
    suggestedAction: `Add ${asset.name} to the correct rack unit or mark the asset as not rack-mounted in notes.`,
  }))
}

export function buildNetworkMissingInformation(data: Pick<NetworkData, 'networkObjects'> & { ipAddressRecords?: IpAddressRecord[] }, workspaceId: string): NetworkMissingInformationItem[] {
  const objectGaps = networkObjectsForWorkspace(data, workspaceId).flatMap((item) =>
    missingFieldsForNetworkObject(item).map((field) => ({
      id: `${item.id}-${field}`,
      workspaceId,
      severity: severityForNetworkField(item, field),
      objectId: item.id,
      objectName: item.name,
      objectType: 'Network' as const,
      field,
      impact: networkMissingImpact(item, field),
      suggestedAction: networkSuggestedAction(item, field),
    })),
  )
  const usage = buildSubnetUsageReport(data, workspaceId)
  const duplicateVlanGaps = usage.duplicateVlans.flatMap((duplicate) =>
    duplicate.networkObjectIds.map((objectId) => {
      const object = data.networkObjects.find((item) => item.id === objectId)
      return object ? {
        id: `${object.id}-Duplicate VLAN ID`,
        workspaceId,
        severity: 'important' as const,
        objectId: object.id,
        objectName: object.name,
        objectType: 'Network' as const,
        field: 'Duplicate VLAN ID',
        impact: `VLAN ${duplicate.vlanId} is documented more than once, which can mislead handover and troubleshooting.`,
        suggestedAction: `Review VLAN ${duplicate.vlanId} and archive or correct duplicate records.`,
      } : undefined
    }).filter(Boolean) as NetworkMissingInformationItem[],
  )
  const vlanSubnetGaps = usage.vlansWithoutSubnet.map((item): NetworkMissingInformationItem => ({
    id: `${item.id}-Linked subnet`,
    workspaceId,
    severity: 'important',
    objectId: item.id,
    objectName: item.name,
    objectType: 'Network',
    field: 'Linked subnet',
    impact: `${item.name} has a VLAN ID but no documented subnet with the same VLAN ID.`,
    suggestedAction: `Document or link the subnet for VLAN ${item.vlanId}.`,
  }))
  const outsideIpGaps = usage.subnets.flatMap((subnet) =>
    subnet.outsideIpIds.map((id) => {
      const record = data.ipAddressRecords?.find((item) => item.id === id)
      return record ? {
        id: `${record.id}-IP outside subnet`,
        workspaceId,
        severity: 'important' as const,
        objectId: record.id,
        objectName: record.ipAddress,
        objectType: 'Network' as const,
        field: 'IP outside subnet',
        impact: `${record.ipAddress} is linked to ${subnet.name}, but it is outside ${subnet.cidr}.`,
        suggestedAction: `Move ${record.ipAddress} to the correct subnet or correct the documented address.`,
      } : undefined
    }).filter(Boolean) as NetworkMissingInformationItem[],
  )

  return [...objectGaps, ...duplicateVlanGaps, ...vlanSubnetGaps, ...outsideIpGaps]
}

export function missingFieldsForNetworkObject(item: NetworkObject) {
  return [
    item.networkType === 'vlan' && !item.vlanId ? 'VLAN ID' : '',
    item.networkType === 'subnet' && !item.cidr?.trim() ? 'CIDR' : '',
    item.networkType === 'subnet' && !item.gateway?.trim() ? 'Gateway' : '',
    item.networkType === 'dhcp_scope' && !item.cidr?.trim() ? 'Subnet/range' : '',
    item.networkType === 'switch' && !item.locationId ? 'Location' : '',
    item.networkType === 'switch_port' && !item.linkedAssetIds.length && !item.linkedLocationIds.length ? 'Linked asset or location' : '',
    item.networkType === 'patch_panel' && !item.locationId ? 'Location' : '',
    item.networkType === 'patch_port' && !item.portLabel?.trim() ? 'Patch port label' : '',
    item.networkType === 'patch_port' && !item.parentNetworkObjectId ? 'Patch panel' : '',
    item.networkType === 'patch_port' && !item.linkedAssetIds.length && !item.linkedLocationIds.length ? 'Linked asset or location' : '',
    item.networkType === 'access_point' && !item.siteId && !item.locationId ? 'Site/location' : '',
    item.networkType === 'ssid' && !item.description?.trim() && !item.notes?.trim() ? 'Purpose/security notes' : '',
    item.networkType === 'firewall' && !item.linkedServiceIds.length && !item.linkedVendorIds.length && !item.linkedContractIds.length ? 'Linked service/vendor/contract' : '',
    item.networkType === 'internet_line' && !item.linkedVendorIds.length && !item.linkedContractIds.length ? 'Vendor/contract' : '',
  ].filter(Boolean)
}

export function buildSubnetUsageReport(data: Pick<NetworkData, 'networkObjects'> & { ipAddressRecords?: IpAddressRecord[] }, workspaceId: string): SubnetUsageReport {
  const networkObjects = networkObjectsForWorkspace(data, workspaceId)
  const subnets = networkObjects.filter((item) => item.networkType === 'subnet')
  const vlans = networkObjects.filter((item) => item.networkType === 'vlan')
  const records = ipAddressRecordsForWorkspace(data, workspaceId)
  const subnetIds = new Set(subnets.map((item) => item.id))
  const duplicateVlans = duplicateVlanGroups(vlans)
  const subnetVlanIds = new Set(subnets.map((item) => item.vlanId).filter((value): value is number => typeof value === 'number'))
  const vlansWithoutSubnet = vlans.filter((item) => typeof item.vlanId === 'number' && !subnetVlanIds.has(item.vlanId))

  return {
    subnets: subnets.map((subnet) => {
      const linked = records.filter((record) => record.subnetId === subnet.id)
      const inside = linked.filter((record) => subnet.cidr?.trim() ? ipInCidr(record.ipAddress, subnet.cidr) : true)
      return {
        subnetId: subnet.id,
        name: subnet.name,
        cidr: subnet.cidr ?? '',
        vlanId: subnet.vlanId,
        capacity: subnet.cidr?.trim() && validateCidr(subnet.cidr) ? subnetCapacity(subnet.cidr) : 0,
        used: countIpStatus(inside, 'used'),
        reserved: countIpStatus(inside, 'reserved'),
        available: countIpStatus(inside, 'available'),
        unknown: countIpStatus(inside, 'unknown'),
        conflict: countIpStatus(inside, 'conflict'),
        outsideIpIds: linked.filter((record) => subnet.cidr?.trim() && !ipInCidr(record.ipAddress, subnet.cidr)).map((record) => record.id),
      }
    }),
    orphanedIpRecords: records.filter((record) => !record.subnetId || !subnetIds.has(record.subnetId)),
    duplicateVlans,
    vlansWithoutSubnet,
  }
}

type SwitchPortMatrixData = Pick<NetworkData, 'networkObjects' | 'assets' | 'locations'>

export function buildSwitchPortMatrix(data: SwitchPortMatrixData, workspaceId: string): SwitchPortMatrix {
  const networkObjects = networkObjectsForWorkspace(data, workspaceId)
  const switches = networkObjects.filter((item) => item.networkType === 'switch')
  const ports = networkObjects.filter((item) => item.networkType === 'switch_port')
  const rows = ports
    .map((port): SwitchPortMatrixRow => {
      const parentSwitch = switches.find((item) => item.id === port.parentNetworkObjectId)
      const assetNames = namesForIds(port.linkedAssetIds, data.assets)
      const locationNames = namesForIds(port.linkedLocationIds, data.locations)
      const patchPanelName = patchPanelForPort(networkObjects, port)
      const missingInfo = missingFieldsForNetworkObject(port)
      return {
        workspaceId,
        switchId: parentSwitch?.id ?? port.parentNetworkObjectId ?? '',
        switchName: parentSwitch?.name ?? 'Unlinked switch',
        portId: port.id,
        portName: port.name,
        portLabel: port.portLabel || port.name,
        status: port.status,
        vlanId: port.vlanId,
        patchPanelName,
        locationNames,
        assetNames,
        notes: port.notes || '',
        reviewStatus: port.reviewStatus ?? 'unknown',
        missingInfo,
      }
    })
    .sort(compareSwitchPortRows)
  return {
    rows,
    missingLabels: rows.filter((row) => row.missingInfo.length || !row.portLabel.trim()),
  }
}

export function buildPatchPanelMapping(data: SwitchPortMatrixData, workspaceId: string): PatchPanelMapping {
  const networkObjects = networkObjectsForWorkspace(data, workspaceId)
  const panels = networkObjects.filter((item) => item.networkType === 'patch_panel').sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: 'base' }))
  const patchPorts = networkObjects.filter((item) => item.networkType === 'patch_port')
  const switchPorts = networkObjects.filter((item) => item.networkType === 'switch_port')
  const switches = networkObjects.filter((item) => item.networkType === 'switch')

  const panelRows = panels.map((panel): PatchPanelMappingPanel => {
    const ports = patchPorts
      .filter((port) => port.parentNetworkObjectId === panel.id)
      .map((port): PatchPanelMappingRow => {
        const switchPort = findSwitchPortForPatchPort(port, switchPorts)
        const parentSwitch = switches.find((item) => item.id === switchPort?.parentNetworkObjectId)
        const locationNames = namesForIds(port.linkedLocationIds, data.locations)
        const assetNames = namesForIds(port.linkedAssetIds, data.assets)
        const missingInfo = [
          !port.portLabel?.trim() ? 'Patch port label' : '',
          !port.parentNetworkObjectId ? 'Patch panel' : '',
          switchPort ? '' : 'Linked switch port',
          !port.linkedAssetIds.length && !port.linkedLocationIds.length ? 'Linked asset or location' : '',
        ].filter(Boolean)

        return {
          workspaceId,
          patchPanelId: panel.id,
          patchPanelName: panel.name,
          patchPortId: port.id,
          patchPortName: port.name,
          patchPortLabel: port.portLabel || port.name,
          switchId: parentSwitch?.id ?? switchPort?.parentNetworkObjectId ?? '',
          switchName: parentSwitch?.name ?? 'Not linked',
          switchPortId: switchPort?.id ?? '',
          switchPortLabel: switchPort?.portLabel || switchPort?.name || 'Not linked',
          status: port.status,
          locationNames,
          assetNames,
          notes: port.notes || '',
          reviewStatus: port.reviewStatus ?? 'unknown',
          missingInfo,
        }
      })
      .sort((left, right) => comparePortLabels(left.patchPortLabel, right.patchPortLabel))

    return {
      patchPanelId: panel.id,
      patchPanelName: panel.name,
      locationName: panel.locationId ? namesForIds([panel.locationId], data.locations)[0] ?? 'Not linked' : 'Not linked',
      ports,
    }
  })
  const rows = panelRows.flatMap((panel) => panel.ports)
  return {
    panels: panelRows,
    rows,
    missingLabels: rows.filter((row) => row.missingInfo.length || !row.patchPortLabel.trim()),
  }
}

export function exportSwitchPortMatrixCsv(data: SwitchPortMatrixData, workspaceId: string) {
  const header = ['Switch', 'Port', 'Status', 'VLAN', 'Patch panel', 'Location', 'Asset', 'Review', 'Missing info', 'Notes']
  const rows = buildSwitchPortMatrix(data, workspaceId).rows.map((row) => [
    row.switchName,
    row.portLabel,
    row.status,
    row.vlanId ?? '',
    row.patchPanelName,
    row.locationNames.join('; ') || 'None linked',
    row.assetNames.join('; ') || 'None linked',
    row.reviewStatus,
    row.missingInfo.join('; ') || 'None',
    row.notes,
  ])
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')
}

function countType(items: NetworkObject[], type: NetworkObjectType) {
  return items.filter((item) => item.networkType === type).length
}

function countIpStatus(items: IpAddressRecord[], status: IpAddressRecord['status']) {
  return items.filter((item) => item.status === status).length
}

function duplicateVlanGroups(vlans: NetworkObject[]): DuplicateVlanItem[] {
  const groups = new Map<number, NetworkObject[]>()
  vlans.forEach((item) => {
    if (typeof item.vlanId !== 'number') return
    groups.set(item.vlanId, [...(groups.get(item.vlanId) ?? []), item])
  })
  return [...groups.entries()]
    .filter(([, items]) => items.length > 1)
    .map(([vlanId, items]) => ({
      vlanId,
      networkObjectIds: items.map((item) => item.id),
      names: items.map((item) => item.name),
    }))
}

function compareSwitchPortRows(left: SwitchPortMatrixRow, right: SwitchPortMatrixRow) {
  const switchCompare = left.switchName.localeCompare(right.switchName, undefined, { numeric: true, sensitivity: 'base' })
  if (switchCompare !== 0) return switchCompare
  return comparePortLabels(left.portLabel, right.portLabel)
}

function comparePortLabels(left: string, right: string) {
  const leftNumeric = /^\d+$/.test(left.trim())
  const rightNumeric = /^\d+$/.test(right.trim())
  if (leftNumeric !== rightNumeric) return leftNumeric ? 1 : -1
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' })
}

function patchPanelForPort(networkObjects: NetworkObject[], port: NetworkObject) {
  const linkedPatchPort = networkObjects.find((item) =>
    item.networkType === 'patch_port'
    && (item.linkedLocationIds.some((id) => port.linkedLocationIds.includes(id)) || item.linkedAssetIds.some((id) => port.linkedAssetIds.includes(id))),
  )
  if (!linkedPatchPort?.parentNetworkObjectId) return ''
  return networkObjects.find((item) => item.id === linkedPatchPort.parentNetworkObjectId && item.networkType === 'patch_panel')?.name ?? ''
}

function findSwitchPortForPatchPort(patchPort: NetworkObject, switchPorts: NetworkObject[]) {
  return switchPorts.find((port) =>
    port.linkedAssetIds.some((id) => patchPort.linkedAssetIds.includes(id))
    || port.linkedLocationIds.some((id) => patchPort.linkedLocationIds.includes(id)),
  )
}

function namesForIds<T extends { id: string; name?: string; displayName?: string; title?: string }>(ids: string[] = [], items: T[]) {
  return ids.map((id) => {
    const item = items.find((candidate) => candidate.id === id)
    return item?.name ?? item?.displayName ?? item?.title ?? id
  })
}

function csvCell(value: unknown) {
  return escapeCsvCell(value)
}

function subnetCapacity(cidr: string) {
  const prefix = Number(cidr.trim().split('/')[1])
  if (prefix >= 32) return 1
  if (prefix === 31) return 2
  return Math.max(0, 2 ** (32 - prefix) - 2)
}

function ipInCidr(ipAddress: string, cidr: string) {
  if (!validateIpv4(ipAddress) || !validateCidr(cidr)) return false
  const [network, prefixText] = cidr.trim().split('/')
  const prefix = Number(prefixText)
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  return (ipv4ToNumber(ipAddress) & mask) === (ipv4ToNumber(network) & mask)
}

function ipv4ToNumber(value: string) {
  return value.split('.').reduce((result, part) => ((result << 8) + Number(part)) >>> 0, 0)
}

function severityForNetworkField(item: NetworkObject, field: string): NetworkMissingInformationItem['severity'] {
  if (item.networkType === 'subnet' && (field === 'CIDR' || field === 'Gateway')) return 'important'
  if (item.networkType === 'firewall' || item.networkType === 'internet_line') return 'important'
  return 'low'
}

function networkMissingImpact(item: NetworkObject, field: string) {
  if (item.networkType === 'switch_port') return `${item.name} cannot reliably guide field support without the ${field.toLowerCase()}.`
  if (item.networkType === 'firewall' || item.networkType === 'internet_line') return `${item.name} escalation and outage context is incomplete.`
  return `${item.name} network documentation is incomplete for handover and troubleshooting.`
}

function networkSuggestedAction(item: NetworkObject, field: string) {
  return `Document ${field.toLowerCase()} for ${networkTypeLabel(item.networkType)} ${item.name}. Do not store passwords or shared secrets.`
}

function isRackMountedAsset(asset: Asset) {
  const text = `${asset.assetType} ${asset.brand} ${asset.model} ${asset.notes}`.toLowerCase()
  return /\b(server|switch|firewall|router|nas|storage|ups|rack|appliance|fortigate|unifi switch)\b/.test(text)
}
