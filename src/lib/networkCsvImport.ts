import type { IpAddressRecord, NetworkObject, NetworkObjectType } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { NetworkCsvImportPreview, NetworkCsvImportPreviewRow, NetworkCsvImportResult, NetworkCsvImportType, NetworkData } from './networkTypes'
import { validateIpAddressRecordDraft, validateNetworkObjectDraft } from './networkValidation'
import { sameText } from './networkUtils'

const networkCsvImportLabels: Record<NetworkCsvImportType, string> = {
  vlans: 'VLAN',
  subnets: 'Subnet',
  ip_records: 'IP record',
  switch_ports: 'Switch port',
  patch_ports: 'Patch port',
  access_points: 'Access point',
  ssids: 'SSID',
}

export function buildNetworkCsvImportPreview(
  data: NetworkData,
  workspaceId: string,
  importType: NetworkCsvImportType,
  csv: string,
): NetworkCsvImportPreview {
  const parsed = parseCsv(csv)
  if (!parsed.headers.length) {
    return {
      importType,
      totalRows: 0,
      importableRows: 0,
      skippedRows: 0,
      errorRows: 0,
      warningRows: 0,
      errors: ['CSV must include a header row.'],
      warnings: [],
      rows: [],
    }
  }

  const rows = parsed.rows.map((values, index): NetworkCsvImportPreviewRow => {
    const draft = csvRowToDraft(values, data, workspaceId, importType, `preview-${index}`)
    const validation = validateCsvDraft(draft, data, workspaceId, importType)
    const errors = Object.values(validation.errors)
    const warnings = Object.values(validation.warnings)
    return {
      rowNumber: index + 2,
      status: errors.length ? 'error' : warnings.length ? 'warning' : 'ready',
      objectType: networkCsvImportLabels[importType],
      name: csvPreviewName(draft, importType),
      errors,
      warnings,
      values,
    }
  })

  const errors = rows.flatMap((row) => row.errors.map((error) => `Row ${row.rowNumber}: ${error}`))
  const warnings = rows.flatMap((row) => row.warnings.map((warning) => `Row ${row.rowNumber}: ${warning}`))
  const errorRows = rows.filter((row) => row.status === 'error').length
  const warningRows = rows.filter((row) => row.status === 'warning').length

  return {
    importType,
    totalRows: rows.length,
    importableRows: rows.length - errorRows,
    skippedRows: errorRows,
    errorRows,
    warningRows,
    errors,
    warnings,
    rows,
  }
}

export function applyNetworkCsvImport(
  data: LocalFirstData,
  workspaceId: string,
  importType: NetworkCsvImportType,
  csv: string,
): NetworkCsvImportResult {
  const preview = buildNetworkCsvImportPreview(data, workspaceId, importType, csv)
  const parsed = parseCsv(csv)
  const now = new Date().toISOString()
  const next: LocalFirstData = {
    ...data,
    networkObjects: [...data.networkObjects],
    ipAddressRecords: [...data.ipAddressRecords],
  }
  let importedCount = 0
  const existingIds = new Set([...next.networkObjects.map((item) => item.id), ...next.ipAddressRecords.map((item) => item.id)])

  parsed.rows.forEach((values, index) => {
    const row = preview.rows[index]
    if (!row || row.status === 'error') return
    const draft = csvRowToDraft(values, next, workspaceId, importType, `${importType}-${index + 1}`)
    if (importType === 'ip_records') {
      const validation = validateIpAddressRecordDraft(draft as Partial<IpAddressRecord>, next, workspaceId)
      if (Object.keys(validation.errors).length) return
      next.ipAddressRecords.push({
        id: uniqueImportId(existingIds, `ip-${workspaceId}-${(validation.value.ipAddress ?? 'record').replaceAll('.', '-')}`),
        workspaceId,
        ipAddress: validation.value.ipAddress ?? '',
        status: validation.value.status ?? 'unknown',
        subnetId: validation.value.subnetId ?? '',
        linkedAssetId: validation.value.linkedAssetId ?? '',
        linkedNetworkObjectId: validation.value.linkedNetworkObjectId ?? '',
        linkedServiceIds: validation.value.linkedServiceIds ?? [],
        notes: validation.value.notes ?? '',
        reviewStatus: 'unknown',
        tagIds: [],
        createdAt: now,
        updatedAt: now,
      })
    } else {
      const validation = validateNetworkObjectDraft(draft as Partial<NetworkObject>, next, workspaceId)
      if (Object.keys(validation.errors).length) return
      const value = validation.value
      next.networkObjects.push({
        id: uniqueImportId(existingIds, `net-${workspaceId}-${importType}-${slugify(value.name ?? 'record')}`),
        workspaceId,
        name: value.name ?? '',
        networkType: value.networkType ?? 'other',
        siteId: value.siteId ?? '',
        locationId: value.locationId ?? '',
        description: value.description ?? '',
        status: value.status ?? 'unknown',
        vlanId: value.vlanId,
        cidr: value.cidr ?? '',
        gateway: value.gateway ?? '',
        dhcpEnabled: value.dhcpEnabled ?? false,
        dnsName: value.dnsName ?? '',
        ipAddress: value.ipAddress ?? '',
        macAddress: value.macAddress ?? '',
        portLabel: value.portLabel ?? '',
        parentNetworkObjectId: value.parentNetworkObjectId ?? '',
        linkedAssetIds: value.linkedAssetIds ?? [],
        linkedServiceIds: value.linkedServiceIds ?? [],
        linkedLocationIds: value.linkedLocationIds ?? [],
        linkedVendorIds: value.linkedVendorIds ?? [],
        linkedContractIds: value.linkedContractIds ?? [],
        linkedKnownIssueIds: value.linkedKnownIssueIds ?? [],
        notes: value.notes ?? '',
        reviewStatus: 'unknown',
        tagIds: [],
        createdAt: now,
        updatedAt: now,
      })
    }
    importedCount += 1
  })

  return {
    data: next,
    preview,
    report: {
      importType,
      importedCount,
      skippedCount: preview.skippedRows,
      errorCount: preview.errorRows,
      warningCount: preview.warningRows,
    },
  }
}

function parseCsv(csv: string) {
  const rows = csvRows(csv).filter((row) => row.some((cell) => cell.trim()))
  const headers = (rows[0] ?? []).map(normalizeHeader)
  return {
    headers,
    rows: rows.slice(1).map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index]?.trim() ?? '']))),
  }
}

function csvRows(csv: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index]
    const next = csv[index + 1]
    if (char === '"' && quoted && next === '"') {
      cell += '"'
      index += 1
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') index += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  row.push(cell)
  rows.push(row)
  return rows
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

function csvRowToDraft(
  row: Record<string, string>,
  data: NetworkData,
  workspaceId: string,
  importType: NetworkCsvImportType,
  fallback: string,
): Partial<NetworkObject> | Partial<IpAddressRecord> {
  const name = firstValue(row, ['name', 'title', 'label'])
  const status = networkStatus(firstValue(row, ['status']))
  const siteId = findByName(data.sites, workspaceId, firstValue(row, ['site', 'site_name']))
  const locationId = findByName(data.locations, workspaceId, firstValue(row, ['location', 'location_name', 'room']))
  const linkedAssetIds = idsForNames(data.assets, workspaceId, firstValue(row, ['asset', 'assets', 'linked_asset', 'linked_assets']))
  const linkedLocationIds = locationId ? [locationId] : idsForNames(data.locations, workspaceId, firstValue(row, ['locations', 'linked_locations']))
  const notes = firstValue(row, ['notes', 'note'])
  const description = firstValue(row, ['description', 'purpose'])
  const vlanId = numberOrUndefined(firstValue(row, ['vlan', 'vlan_id', 'vlanid']))

  if (importType === 'ip_records') {
    return {
      workspaceId,
      ipAddress: firstValue(row, ['ip_address', 'ipaddress', 'ip', 'address']),
      status: ipStatus(firstValue(row, ['status'])),
      subnetId: findSubnet(data, workspaceId, firstValue(row, ['subnet', 'cidr', 'subnet_cidr'])),
      linkedAssetId: linkedAssetIds[0] ?? '',
      linkedNetworkObjectId: findByName(data.networkObjects, workspaceId, firstValue(row, ['network_object', 'device', 'switch', 'ap', 'firewall'])),
      linkedServiceIds: idsForNames(data.services, workspaceId, firstValue(row, ['service', 'services'])),
      notes,
    }
  }

  const base: Partial<NetworkObject> = {
    workspaceId,
    name,
    status,
    siteId,
    locationId,
    description,
    notes,
    vlanId,
    linkedAssetIds,
    linkedServiceIds: idsForNames(data.services, workspaceId, firstValue(row, ['service', 'services'])),
    linkedLocationIds,
    linkedVendorIds: idsForNames(data.vendors, workspaceId, firstValue(row, ['vendor', 'vendors'])),
    linkedContractIds: idsForNames(data.contracts, workspaceId, firstValue(row, ['contract', 'contracts'])),
    linkedKnownIssueIds: [],
  }

  if (importType === 'vlans') return { ...base, networkType: 'vlan' }
  if (importType === 'subnets') {
    return {
      ...base,
      networkType: 'subnet',
      cidr: firstValue(row, ['cidr', 'subnet', 'range']),
      gateway: firstValue(row, ['gateway', 'default_gateway']),
      dhcpEnabled: truthy(firstValue(row, ['dhcp', 'dhcp_enabled'])),
    }
  }
  if (importType === 'switch_ports') {
    return {
      ...base,
      networkType: 'switch_port',
      name: name || firstValue(row, ['port', 'port_label', 'interface', 'interface_name']) || fallback,
      portLabel: firstValue(row, ['port', 'port_label', 'interface', 'interface_name']) || name,
      parentNetworkObjectId: findNetworkObjectByType(data, workspaceId, 'switch', firstValue(row, ['switch', 'parent', 'device'])),
    }
  }
  if (importType === 'patch_ports') {
    return {
      ...base,
      networkType: 'patch_port',
      name: name || firstValue(row, ['port', 'patch_port', 'port_label', 'label']) || fallback,
      portLabel: firstValue(row, ['port', 'patch_port', 'port_label', 'label']) || name,
      parentNetworkObjectId: findNetworkObjectByType(data, workspaceId, 'patch_panel', firstValue(row, ['patch_panel', 'panel', 'parent'])),
    }
  }
  if (importType === 'access_points') {
    return {
      ...base,
      networkType: 'access_point',
      ipAddress: firstValue(row, ['ip_address', 'ipaddress', 'ip']),
      macAddress: firstValue(row, ['mac', 'mac_address']),
      dnsName: firstValue(row, ['dns', 'dns_name', 'hostname']),
    }
  }
  return {
    ...base,
    networkType: 'ssid',
    name: firstValue(row, ['ssid', 'name']) || name,
  }
}

function validateCsvDraft(
  draft: Partial<NetworkObject> | Partial<IpAddressRecord>,
  data: NetworkData,
  workspaceId: string,
  importType: NetworkCsvImportType,
) {
  return importType === 'ip_records'
    ? validateIpAddressRecordDraft(draft as Partial<IpAddressRecord>, data, workspaceId)
    : validateNetworkObjectDraft(draft as Partial<NetworkObject>, data, workspaceId)
}

function csvPreviewName(draft: Partial<NetworkObject> | Partial<IpAddressRecord>, importType: NetworkCsvImportType) {
  if (importType === 'ip_records') return (draft as Partial<IpAddressRecord>).ipAddress ?? ''
  const object = draft as Partial<NetworkObject>
  return object.name || object.portLabel || object.cidr || ''
}

function firstValue(row: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    const normalized = normalizeHeader(key)
    if (row[normalized]?.trim()) return row[normalized].trim()
  }
  return ''
}

function networkStatus(value: string): NetworkObject['status'] {
  const normalized = value.trim().toLowerCase()
  return normalized === 'active' || normalized === 'planned' || normalized === 'deprecated' || normalized === 'unknown' ? normalized : 'unknown'
}

function ipStatus(value: string): IpAddressRecord['status'] {
  const normalized = value.trim().toLowerCase()
  return normalized === 'used' || normalized === 'reserved' || normalized === 'available' || normalized === 'unknown' || normalized === 'conflict' ? normalized : 'unknown'
}

function numberOrUndefined(value: string) {
  if (!value.trim()) return undefined
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : undefined
}

function truthy(value: string) {
  return /^(true|yes|y|1|enabled)$/i.test(value.trim())
}

function findByName<T extends { id: string; workspaceId: string; archivedAt?: string; name?: string; displayName?: string; title?: string; assetTag?: string; username?: string; email?: string }>(
  items: T[],
  workspaceId: string,
  value: string,
) {
  if (!value.trim()) return ''
  const tokens = splitMultiValue(value)
  const match = items.find((item) =>
    item.workspaceId === workspaceId
    && !item.archivedAt
    && tokens.some((token) =>
      sameText(item.id, token)
      || sameText(item.name, token)
      || sameText(item.displayName, token)
      || sameText(item.title, token)
      || sameText(item.assetTag, token)
      || sameText(item.username, token)
      || sameText(item.email, token),
    ),
  )
  return match?.id ?? ''
}

function idsForNames<T extends { id: string; workspaceId: string; archivedAt?: string; name?: string; displayName?: string; title?: string; assetTag?: string; username?: string; email?: string }>(
  items: T[],
  workspaceId: string,
  value: string,
) {
  return splitMultiValue(value)
    .map((token) => findByName(items, workspaceId, token))
    .filter(Boolean)
}

function splitMultiValue(value: string) {
  return value.split(/[;|]/).map((item) => item.trim()).filter(Boolean)
}

function findSubnet(data: NetworkData, workspaceId: string, value: string) {
  if (!value.trim()) return ''
  const normalized = value.trim()
  const match = data.networkObjects.find((item) =>
    item.workspaceId === workspaceId
    && !item.archivedAt
    && item.networkType === 'subnet'
    && (sameText(item.id, normalized) || sameText(item.name, normalized) || sameText(item.cidr, normalized)),
  )
  return match?.id ?? ''
}

function findNetworkObjectByType(data: NetworkData, workspaceId: string, type: NetworkObjectType, value: string) {
  if (!value.trim()) return ''
  const match = data.networkObjects.find((item) =>
    item.workspaceId === workspaceId
    && !item.archivedAt
    && item.networkType === type
    && (sameText(item.id, value) || sameText(item.name, value) || sameText(item.portLabel, value)),
  )
  return match?.id ?? ''
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'record'
}

function uniqueImportId(existingIds: Set<string>, base: string) {
  const slug = slugify(base)
  let id = slug
  let index = 2
  while (existingIds.has(id)) {
    id = `${slug}-${index}`
    index += 1
  }
  existingIds.add(id)
  return id
}
