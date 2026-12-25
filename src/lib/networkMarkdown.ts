import type { NetworkObject } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { DocumentationPackIncludeSettings } from './documentationPackTypes'
import { bullets, documented, linkedNames, nameOf, reviewLines, table } from './markdownFormat'
import { buildNetworkOverview, buildPatchPanelMapping, buildRackLayout, buildSubnetUsageReport, buildSwitchPortMatrix } from './networkReports'
import { networkTypeLabel } from './networkUtils'
import type { MissingInformationItem } from './workspaceTypes'

type Detail = 'compact' | 'standard' | 'extended'
/**
 * The sections a pack leaves out. Their links are gone from the data as well, so a list has to skip
 * the matching lines and columns: "None linked" would claim that nobody documented them.
 */
type Shown = Partial<DocumentationPackIncludeSettings>
type Column<T> = [title: string, cell: (row: T) => string | number, visible?: boolean]

const columns = <T>(rows: T[], list: Column<T>[], empty: string) => {
  const visible = list.filter(([, , show]) => show !== false)
  return table(visible.map(([title]) => title), rows.map((row) => visible.map(([, cell]) => cell(row))), empty)
}

export const vlanTypes = ['vlan', 'subnet', 'dhcp_scope']
export const switchTypes = ['switch', 'switch_port', 'patch_panel', 'patch_port']
export const wifiTypes = ['access_point', 'ssid']
export const internetTypes = ['firewall', 'internet_line']

export const networkObjectsOfType = (data: LocalFirstData, types: string[]) => data.networkObjects.filter((item) => types.includes(item.networkType))

export function networkCounts(data: LocalFirstData, workspaceId: string, gaps?: MissingInformationItem[]) {
  const overview = buildNetworkOverview(data, workspaceId)
  return bullets([
    `VLANs: ${overview.vlans}`,
    `Subnets: ${overview.subnets}`,
    `Switches: ${overview.switches}`,
    `Documented ports: ${overview.documentedPorts}`,
    `APs/SSIDs: ${overview.wifi}`,
    `Firewalls/internet lines: ${overview.firewallsAndInternet}`,
    `DNS/DHCP records: ${overview.dnsDhcp}`,
    `IP registry records: ${overview.ipRecords}`,
    `IP conflicts: ${overview.ipConflicts}`,
    ...(gaps ? [`Missing network information: ${gaps.length}`] : []),
  ], '')
}

export const networkGapLines = (gaps: MissingInformationItem[], compact = false) =>
  bullets(gaps.map((item) => `[${item.severity}] ${item.objectName}: ${item.field}${compact ? '' : ` - ${item.suggestedAction}`}`), 'No network documentation gaps.')

const networkAddress = (item: NetworkObject) => item.cidr || item.ipAddress || (item.vlanId ? `VLAN ${item.vlanId}` : '')

/** Falls back to the documented asset addresses when nobody described the network itself. */
export function networkSummary(data: LocalFirstData) {
  const items: Array<[string, string]> = data.networkObjects.length
    ? data.networkObjects.map((item) => [`${item.name} (${networkTypeLabel(item.networkType)})`, networkAddress(item)])
    : data.assets.filter((asset) => asset.ipAddress && asset.ipAddress !== 'N/A').map((asset) => [asset.name, asset.ipAddress])
  return bullets(items.map(([name, address]) => address ? `${name} - ${address}` : name), 'No network records or IP addresses documented.')
}

export function networkObjectList(data: LocalFirstData, items: NetworkObject[], level = '##', detail: Detail = 'standard', shown: Shown = {}) {
  return items.map((item) => [
    `${level} ${item.name}`,
    `- Type: ${networkTypeLabel(item.networkType)}`,
    `- Status: ${item.status}`,
    `- Site: ${nameOf(data.sites, item.siteId) || 'Not linked'}`,
    `- Location: ${nameOf(data.locations, item.locationId) || 'Not linked'}`,
    item.vlanId && `- VLAN ID: ${item.vlanId}`,
    item.cidr && `- CIDR: ${item.cidr}`,
    item.gateway && `- Gateway: ${item.gateway}`,
    item.dnsName && `- DNS/DHCP name: ${item.dnsName}`,
    item.ipAddress && `- IP address: ${item.ipAddress}`,
    item.portLabel && `- Port label: ${item.portLabel}`,
    ...(detail === 'compact' ? [] : [
      item.macAddress && `- MAC address: ${item.macAddress}`,
      item.parentNetworkObjectId && `- Parent: ${nameOf(data.networkObjects, item.parentNetworkObjectId)}`,
      item.connectedNetworkObjectId && `- Connected to: ${nameOf(data.networkObjects, item.connectedNetworkObjectId)}`,
      shown.includeAssets !== false && `- Assets: ${linkedNames(item.linkedAssetIds, data.assets)}`,
      shown.includeServices !== false && `- Services: ${linkedNames(item.linkedServiceIds, data.services)}`,
      `- Locations: ${linkedNames(item.linkedLocationIds, data.locations)}`,
      shown.includeVendorsLicensesContracts !== false && `- Vendors: ${linkedNames(item.linkedVendorIds, data.vendors)}`,
      shown.includeVendorsLicensesContracts !== false && `- Contracts: ${linkedNames(item.linkedContractIds, data.contracts)}`,
      shown.includeKnownIssues !== false && `- Known issues: ${linkedNames(item.linkedKnownIssueIds, data.knownIssues)}`,
      detail === 'extended' && reviewLines(item),
      `- Description: ${documented(item.description)}`,
      `- Notes: ${item.notes || 'No notes documented.'}`,
    ]),
  ].filter(Boolean).join('\n')).join('\n\n') || '- No network objects documented.'
}

export function switchPortMatrixList(data: LocalFirstData, workspaceId: string, level = '##', shown: Shown = {}) {
  const matrix = buildSwitchPortMatrix(data, workspaceId)
  return [
    `${level} Switch Port Matrix`,
    '',
    columns(matrix.rows, [
      ['Switch', (row) => row.switchName],
      ['Port', (row) => row.portLabel],
      ['Status', (row) => row.status],
      ['VLAN', (row) => row.vlanId ?? 'Not documented'],
      ['Patch panel', (row) => row.patchPanelName || 'Not documented'],
      ['Location', (row) => row.locationNames.join(', ') || 'None linked'],
      ['Asset', (row) => row.assetNames.join(', ') || 'None linked', shown.includeAssets],
      ['Review', (row) => row.reviewStatus, shown.includeReviewLifecycle],
      ['Missing info', (row) => row.missingInfo.join(', ') || 'None', shown.includeMissingInfo],
    ], 'No switch ports documented.'),
    ...(matrix.rows.length && shown.includeMissingInfo !== false ? [
      '',
      `${level} Missing Port Labels / Relations`,
      bullets(matrix.missingLabels.map((row) => `${row.switchName} ${row.portLabel}: ${row.missingInfo.join(', ') || 'Missing port label'}`), 'No switch port label or relation gaps.'),
    ] : []),
  ].join('\n')
}

export function patchPanelMappingList(data: LocalFirstData, workspaceId: string, level = '##', shown: Shown = {}) {
  const mapping = buildPatchPanelMapping(data, workspaceId)
  return [
    `${level} Patch Panel Mapping`,
    '',
    columns(mapping.rows, [
      ['Patch panel', (row) => row.patchPanelName],
      ['Patch port', (row) => row.patchPortLabel],
      ['Switch', (row) => row.switchName],
      ['Switch port', (row) => row.switchPortLabel],
      ['Location', (row) => row.locationNames.join(', ') || 'None linked'],
      ['Asset', (row) => row.assetNames.join(', ') || 'None linked', shown.includeAssets],
      ['Review', (row) => row.reviewStatus, shown.includeReviewLifecycle],
      ['Missing info', (row) => row.missingInfo.join(', ') || 'None', shown.includeMissingInfo],
    ], 'No patch panel ports documented.'),
    ...(mapping.rows.length && shown.includeMissingInfo !== false ? [
      '',
      `${level} Missing Patch Labels / Physical Links`,
      bullets(mapping.missingLabels.map((row) => `${row.patchPanelName} ${row.patchPortLabel}: ${row.missingInfo.join(', ') || 'Missing patch port label'}`), 'No patch panel label or physical-link gaps.'),
    ] : []),
  ].join('\n')
}

export function rackLayoutList(data: LocalFirstData, workspaceId: string, level = '##', shown: Shown = {}) {
  const layout = buildRackLayout(data, workspaceId)
  const withAssets = shown.includeAssets !== false
  return [
    `${level} Rack Layout`,
    '',
    layout.racks.length
      ? columns(layout.units, [
        ['Rack', (unit) => unit.rackName],
        ['Unit', (unit) => `U${unit.unit}`],
        ['Asset / label', (unit) => unit.assetName || unit.label || 'No asset linked', withAssets],
        ['Label', (unit) => unit.label || '-', !withAssets],
        ['Type', (unit) => unit.assetType || 'Rack note', withAssets],
        ['Notes', (unit) => unit.notes || 'No notes documented.'],
      ], 'No rack units documented.')
      : '- No racks documented.',
    ...(withAssets && shown.includeMissingInfo !== false ? [
      '',
      `${level} Rack Position Gaps`,
      bullets(layout.missingRackPositions.map((item) => `${item.objectName}: ${item.suggestedAction}`), 'No rack-mounted asset position gaps.'),
    ] : []),
  ].join('\n')
}

export function ipAddressRegistryList(data: LocalFirstData, level = '##', shown: Shown = {}) {
  return data.ipAddressRecords.map((item) => [
    `${level} ${item.ipAddress}`,
    `- Status: ${item.status}`,
    `- Subnet: ${nameOf(data.networkObjects, item.subnetId) || 'Not linked'}`,
    shown.includeAssets !== false && `- Asset: ${nameOf(data.assets, item.linkedAssetId) || 'Not linked'}`,
    `- Network object: ${nameOf(data.networkObjects, item.linkedNetworkObjectId) || 'Not linked'}`,
    shown.includeServices !== false && `- Services: ${linkedNames(item.linkedServiceIds, data.services)}`,
    shown.includeReviewLifecycle !== false && reviewLines(item),
    `- Notes: ${item.notes || 'No notes documented.'}`,
  ].filter(Boolean).join('\n')).join('\n\n') || '- No IP address registry records documented.'
}

export function subnetVlanUsageList(data: LocalFirstData, workspaceId: string, level = '##', shown: Shown = {}) {
  const report = buildSubnetUsageReport(data, workspaceId)
  return [
    `${level} Subnet Capacity`,
    table(['Subnet', 'CIDR', 'VLAN ID', 'Capacity', 'Used', 'Reserved', 'Available', 'Unknown', 'Conflicts', 'Outside IP records'], report.subnets.map((subnet) =>
      [subnet.name, documented(subnet.cidr), subnet.vlanId ?? 'Not documented', subnet.capacity, subnet.used, subnet.reserved, subnet.available, subnet.unknown, subnet.conflict, linkedNames(subnet.outsideIpIds, data.ipAddressRecords, 'None')]), 'No subnets documented.'),
    '',
    `${level} Duplicate VLAN IDs`,
    bullets(report.duplicateVlans.map((item) => `VLAN ${item.vlanId}: ${item.names.join(', ')}`), 'No duplicate VLAN IDs documented.'),
    ...(shown.includeMissingInfo === false ? [] : [
      '',
      `${level} VLANs Without Subnets`,
      bullets(report.vlansWithoutSubnet.map((item) => `${item.name}: VLAN ${item.vlanId} has no matching documented subnet.`), 'No VLANs without a documented subnet.'),
      '',
      `${level} IP Records Without Valid Subnet`,
      bullets(report.orphanedIpRecords.map((item) => `${item.ipAddress} (${item.status})`), 'No IP records without a valid subnet.'),
    ]),
  ].join('\n')
}
