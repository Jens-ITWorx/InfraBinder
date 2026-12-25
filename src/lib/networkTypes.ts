import type { IpAddressRecord, NetworkObject, NetworkObjectType, Rack, RackUnit } from '../types'
import type { LocalFirstData } from '../types/dataContracts'

export type NetworkData = Pick<LocalFirstData, 'networkObjects' | 'ipAddressRecords' | 'racks' | 'rackUnits' | 'sites' | 'locations' | 'assets' | 'services' | 'vendors' | 'contracts' | 'knownIssues'>

export interface NetworkValidationResult {
  value: Partial<NetworkObject>
  errors: Record<string, string>
  warnings: Record<string, string>
}

export interface IpAddressValidationResult {
  value: Partial<IpAddressRecord>
  errors: Record<string, string>
  warnings: Record<string, string>
}

export interface RackValidationResult {
  value: Partial<Rack>
  errors: Record<string, string>
  warnings: Record<string, string>
}

export interface RackUnitValidationResult {
  value: Partial<RackUnit>
  errors: Record<string, string>
  warnings: Record<string, string>
}

export interface NetworkOverview {
  vlans: number
  subnets: number
  switches: number
  documentedPorts: number
  wifi: number
  firewallsAndInternet: number
  dnsDhcp: number
  knownIssues: number
  missingInfo: number
  reviewOverdue: number
  ipRecords: number
  ipConflicts: number
}

export interface NetworkMissingInformationItem {
  id: string
  workspaceId: string
  severity: 'critical' | 'important' | 'low'
  objectId: string
  objectName: string
  objectType: 'Network'
  field: string
  impact: string
  suggestedAction: string
}

export interface SubnetUsageItem {
  subnetId: string
  name: string
  cidr: string
  vlanId?: number
  /** Usable IPv4 hosts; 0 when unknown or IPv6, where a percentage means nothing. */
  capacity: number
  /** Distinct documented addresses inside the range. */
  documented: number
  used: number
  reserved: number
  available: number
  unknown: number
  conflict: number
  outsideIpIds: string[]
}

export interface DuplicateVlanItem {
  vlanId: number
  networkObjectIds: string[]
  names: string[]
}

export interface SubnetUsageReport {
  subnets: SubnetUsageItem[]
  orphanedIpRecords: IpAddressRecord[]
  duplicateVlans: DuplicateVlanItem[]
  vlansWithoutSubnet: NetworkObject[]
}

export interface SwitchPortMatrixRow {
  workspaceId: string
  switchId: string
  switchName: string
  portId: string
  portName: string
  portLabel: string
  status: NetworkObject['status']
  vlanId?: number
  /** Empty when no cable to a patch port is documented. */
  patchPanelName: string
  patchPortLabel: string
  locationNames: string[]
  assetNames: string[]
  notes: string
  reviewStatus: string
  missingInfo: string[]
}

export interface SwitchPortMatrix {
  rows: SwitchPortMatrixRow[]
  missingLabels: SwitchPortMatrixRow[]
}

export interface PatchPanelMappingRow {
  workspaceId: string
  patchPanelId: string
  patchPanelName: string
  patchPortId: string
  patchPortName: string
  patchPortLabel: string
  switchId: string
  switchName: string
  switchPortId: string
  switchPortLabel: string
  status: NetworkObject['status']
  locationNames: string[]
  assetNames: string[]
  notes: string
  reviewStatus: string
  missingInfo: string[]
}

export interface PatchPanelMappingPanel {
  patchPanelId: string
  patchPanelName: string
  locationName: string
  ports: PatchPanelMappingRow[]
}

export interface PatchPanelMapping {
  panels: PatchPanelMappingPanel[]
  rows: PatchPanelMappingRow[]
  missingLabels: PatchPanelMappingRow[]
}

export interface RackLayoutRack extends Rack {
  siteName: string
  locationName: string
}

export interface RackLayoutUnit extends RackUnit {
  rackName: string
  assetName: string
  assetType: string
}

export interface RackMissingInformationItem {
  id: string
  workspaceId: string
  severity: 'critical' | 'important' | 'low'
  objectId: string
  objectName: string
  objectType: 'Asset'
  field: string
  impact: string
  suggestedAction: string
}

export interface RackLayout {
  racks: RackLayoutRack[]
  units: RackLayoutUnit[]
  missingRackPositions: RackMissingInformationItem[]
}

export type NetworkCsvImportType =
  | 'vlans'
  | 'subnets'
  | 'ip_records'
  | 'switch_ports'
  | 'patch_ports'
  | 'access_points'
  | 'ssids'

export interface NetworkCsvImportPreviewRow {
  rowNumber: number
  status: 'ready' | 'warning' | 'skipped' | 'error'
  objectType: string
  name: string
  errors: string[]
  warnings: string[]
  values: Record<string, string>
}

export interface NetworkCsvImportPreview {
  importType: NetworkCsvImportType
  totalRows: number
  importableRows: number
  skippedRows: number
  errorRows: number
  warningRows: number
  errors: string[]
  warnings: string[]
  rows: NetworkCsvImportPreviewRow[]
}

export interface NetworkCsvImportResult {
  data: LocalFirstData
  preview: NetworkCsvImportPreview
  report: {
    importType: NetworkCsvImportType
    importedCount: number
    skippedCount: number
    errorCount: number
    warningCount: number
  }
}

export const networkObjectTypes: NetworkObjectType[] = [
  'vlan',
  'subnet',
  'dhcp_scope',
  'dns_zone',
  'switch',
  'switch_port',
  'patch_panel',
  'patch_port',
  'firewall',
  'access_point',
  'ssid',
  'internet_line',
  'other',
]
