import type { IpAddressRecord, NetworkObject, NetworkObjectType } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { overflowWarnings, parseCsvRows, rowContainsSecret } from './csvImportParsing'
import { importPlace, importReference, importReferences, normalize, splitImportList, uniqueImportId } from './csvImportReferences'
import { ipKey, parseCidr } from './networkAddress'
import { portName, syncPortLinks } from './networkPorts'
import type { NetworkCsvImportPreview, NetworkCsvImportPreviewRow, NetworkCsvImportResult, NetworkCsvImportType, NetworkData } from './networkTypes'
import { networkTypeLabel } from './networkUtils'
import { validateIpAddressRecordDraft, validateNetworkObjectDraft } from './networkValidation'

const objectTypes: Record<Exclude<NetworkCsvImportType, 'ip_records'>, NetworkObjectType> = {
  vlans: 'vlan',
  subnets: 'subnet',
  switch_ports: 'switch_port',
  patch_ports: 'patch_port',
  access_points: 'access_point',
  ssids: 'ssid',
}

type Draft = Partial<Omit<NetworkObject, 'status'>> & Partial<Omit<IpAddressRecord, 'status'>> & { status?: NetworkObject['status'] | IpAddressRecord['status'] }
type Cells = (...keys: string[]) => string

export function buildNetworkCsvImportPreview(
  data: NetworkData,
  workspaceId: string,
  importType: NetworkCsvImportType,
  csv: string,
): NetworkCsvImportPreview {
  return planNetworkCsvImport(data, workspaceId, importType, csv).preview
}

export function applyNetworkCsvImport(
  data: LocalFirstData,
  workspaceId: string,
  importType: NetworkCsvImportType,
  csv: string,
): NetworkCsvImportResult {
  const { preview, next } = planNetworkCsvImport(data, workspaceId, importType, csv)
  return {
    data: { ...data, networkObjects: next.networkObjects, ipAddressRecords: next.ipAddressRecords },
    preview,
    report: {
      importType,
      importedCount: preview.importableRows,
      skippedCount: preview.skippedRows,
      errorCount: preview.errorRows,
      warningCount: preview.warningRows,
    },
  }
}

/** Preview and import share this walk, so each row is checked against the workspace and the rows before it. */
function planNetworkCsvImport(data: NetworkData, workspaceId: string, importType: NetworkCsvImportType, csv: string) {
  let next = data
  let parsed: ReturnType<typeof parseCsvRows>
  try {
    parsed = parseCsvRows(csv)
  } catch (error) {
    return { next, preview: summarize(importType, [], [`Could not read the CSV: ${error instanceof Error ? error.message : 'unknown format'}`]) }
  }
  if (!parsed.headers.length) return { next, preview: summarize(importType, [], ['CSV must include a header row.']) }

  const now = new Date().toISOString()
  const isIp = importType === 'ip_records'
  const label = isIp ? 'IP record' : networkTypeLabel(objectTypes[importType])
  const takenIds = new Set([...data.networkObjects, ...data.ipAddressRecords].map((item) => item.id))
  const imported: { rowNumber: number; draft: Draft }[] = []
  const validate = (draft: Draft, source: NetworkData) => isIp
    ? validateIpAddressRecordDraft(draft as Partial<IpAddressRecord>, source, workspaceId)
    : validateNetworkObjectDraft(draft as Partial<NetworkObject>, source, workspaceId)

  const rows = parsed.rows.map((values, index): NetworkCsvImportPreviewRow => {
    const rowNumber = parsed.rowNumbers[index]
    const warnings = overflowWarnings(parsed.overflow[index])
    const cells = cellReader(values)
    const draft = isIp ? ipDraft(cells, next, workspaceId, warnings) : objectDraft(cells, next, workspaceId, importType, warnings)
    const validation = validate(draft, next)
    const value = validation.value as Draft
    const errors = Object.values(validation.errors)
    if (rowContainsSecret(values) && !errors.some((error) => /remove password/i.test(error))) errors.push('Remove password, secret, token or API key terms before importing.')

    const otherType = isIp ? undefined : describedType(cells('networktype'), objectTypes[importType])
    const known = [...(isIp ? data.ipAddressRecords : data.networkObjects)].find((item) => item.workspaceId === workspaceId && !item.archivedAt && identity(item) === identity(value))
    const earlier = imported.find((item) => identity(item.draft) === identity(value))
    const status = errors.length ? 'error' : otherType || known || earlier ? 'skipped' : 'ready'
    if (status === 'skipped') {
      const reason = otherType
        ? `This row describes a ${otherType}, not a ${label}.`
        : known ? 'This record is already in this workspace.' : `This row repeats row ${earlier?.rowNumber} of this file.`
      return { rowNumber, status, objectType: label, name: previewName(draft), errors, warnings: [reason], values }
    }

    const fromWorkspace = Object.values(validate(draft, data).warnings)
    const conflict = conflictKey(value) && imported.find((item) => conflictKey(item.draft) === conflictKey(value))
    if (conflict) warnings.unshift(`${conflictLabels[importType]} repeats row ${conflict.rowNumber} of this file.`)
    warnings.push(...fromWorkspace, ...Object.values(validation.warnings).filter((warning) => !fromWorkspace.includes(warning) && !/already documented/.test(warning)))

    if (status === 'ready') {
      const base = isIp ? `ip-${workspaceId}-${value.ipAddress}` : `net-${workspaceId}-${importType}-${value.name}`
      const record = { ...value, id: uniqueImportId(takenIds, slugify(base)), reviewStatus: 'unknown', tagIds: [], createdAt: now, updatedAt: now }
      next = isIp
        ? { ...next, ipAddressRecords: [...next.ipAddressRecords, record as unknown as IpAddressRecord] }
        : { ...next, networkObjects: syncPortLinks([...next.networkObjects, record as unknown as NetworkObject], record as unknown as NetworkObject) }
      imported.push({ rowNumber, draft: value })
    }
    return { rowNumber, status: status === 'ready' && warnings.length ? 'warning' : status, objectType: label, name: previewName(draft), errors, warnings, values }
  })

  return { next, preview: summarize(importType, rows, []) }
}

function summarize(importType: NetworkCsvImportType, rows: NetworkCsvImportPreviewRow[], errors: string[]): NetworkCsvImportPreview {
  const count = (status: NetworkCsvImportPreviewRow['status']) => rows.filter((row) => row.status === status).length
  return {
    importType,
    totalRows: rows.length,
    importableRows: count('ready') + count('warning'),
    skippedRows: count('error') + count('skipped'),
    errorRows: count('error'),
    warningRows: count('warning'),
    errors: [...errors, ...rows.flatMap((row) => row.errors.map((error) => `Row ${row.rowNumber}: ${error}`))],
    warnings: rows.flatMap((row) => row.warnings.map((warning) => `Row ${row.rowNumber}: ${warning}`)),
    rows,
  }
}

/** Reads by column name whatever its spelling: vlanId, vlan_id and "VLAN ID" are one column. */
function cellReader(row: Record<string, string>): Cells {
  const cells = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.replaceAll('_', ''), value]))
  return (...keys) => keys.map((key) => cells[key]?.trim()).find(Boolean) ?? ''
}

function ipDraft(cells: Cells, data: NetworkData, workspaceId: string, warnings: string[]): Draft {
  return {
    workspaceId,
    ipAddress: cells('ipaddress', 'ip', 'address'),
    status: ipStatus(cells('status'), warnings),
    subnetId: importReference(data.networkObjects.filter((item) => item.networkType === 'subnet'), workspaceId, 'Subnet', cells('subnet', 'cidr', 'subnetcidr'), warnings),
    linkedAssetId: importReference(data.assets, workspaceId, 'Asset', cells('asset', 'linkedasset', 'assets', 'linkedassets'), warnings),
    linkedNetworkObjectId: importReference(data.networkObjects, workspaceId, 'Network object', cells('networkobject', 'device', 'switch', 'ap', 'firewall'), warnings),
    linkedServiceIds: importReferences(data.services, workspaceId, 'Service', cells('service', 'services', 'linkedservices'), warnings),
    notes: cells('notes', 'note'),
  }
}

function objectDraft(cells: Cells, data: NetworkData, workspaceId: string, importType: Exclude<NetworkCsvImportType, 'ip_records'>, warnings: string[]): Draft {
  const networkType = objectTypes[importType]
  const location = cells('location', 'locationname', 'room')
  const severalLocations = splitImportList(location).length > 1
  const place = importPlace(data, workspaceId, {
    site: cells('site', 'sitename'),
    siteId: cells('siteid'),
    location: severalLocations ? '' : location,
    locationId: cells('locationid'),
  }, warnings)
  const linkedLocations = cells('linkedlocations', 'locations') || (severalLocations ? location : '')
  const portLabel = importType === 'patch_ports' ? cells('port', 'patchport', 'portlabel', 'label') : importType === 'switch_ports' ? cells('port', 'portlabel', 'interface', 'interfacename') : cells('portlabel')
  const name = importType === 'ssids' ? cells('ssid', 'name', 'title', 'label') : cells('name', 'title', 'label')
  const isPortImport = importType === 'switch_ports' || importType === 'patch_ports'

  const draft: Draft = {
    workspaceId,
    networkType,
    name: isPortImport ? name || portLabel : name,
    status: networkStatus(cells('status'), warnings),
    ...place,
    description: cells('description', 'purpose'),
    notes: cells('notes', 'note'),
    vlanId: vlanNumber(cells('vlan', 'vlanid'), data, workspaceId, networkType, warnings),
    cidr: importType === 'subnets' ? cells('cidr', 'subnet', 'range') : cells('cidr'),
    gateway: cells('gateway', 'defaultgateway'),
    dhcpEnabled: /^(true|yes|y|1|enabled)$/i.test(cells('dhcp', 'dhcpenabled')),
    dnsName: cells('dns', 'dnsname', 'hostname'),
    ipAddress: cells('ipaddress', 'ip'),
    macAddress: cells('mac', 'macaddress'),
    portLabel: isPortImport ? portLabel || name : portLabel,
    linkedAssetIds: importReferences(data.assets, workspaceId, 'Asset', cells('asset', 'assets', 'linkedasset', 'linkedassets'), warnings),
    linkedServiceIds: importReferences(data.services, workspaceId, 'Service', cells('service', 'services', 'linkedservices'), warnings),
    linkedLocationIds: linkedLocations ? importReferences(data.locations, workspaceId, 'Location', linkedLocations, warnings) : place.locationId ? [place.locationId] : [],
    linkedVendorIds: importReferences(data.vendors, workspaceId, 'Vendor', cells('vendor', 'vendors'), warnings),
    linkedContractIds: importReferences(data.contracts, workspaceId, 'Contract', cells('contract', 'contracts'), warnings),
    linkedKnownIssueIds: [],
  }
  if (!isPortImport) return { ...draft, parentNetworkObjectId: importReference(data.networkObjects, workspaceId, 'Parent', cells('parent'), warnings) }

  const isSwitchPort = importType === 'switch_ports'
  const devices = data.networkObjects.filter((item) => item.networkType === (isSwitchPort ? 'switch' : 'patch_panel'))
  return {
    ...draft,
    parentNetworkObjectId: importReference(devices, workspaceId, isSwitchPort ? 'Switch' : 'Patch panel', isSwitchPort ? cells('switch', 'parent', 'device') : cells('patchpanel', 'panel', 'parent'), warnings),
    connectedNetworkObjectId: isSwitchPort
      ? cable(data, workspaceId, cells('patchpanel', 'panel'), cells('connectedto', 'patchport', 'connectedport'), warnings)
      : cable(data, workspaceId, cells('switch'), cells('connectedto', 'switchport', 'connectedport'), warnings),
  }
}

/** Finds the far end of a cable by port name, or by port label plus the device it sits in. */
function cable(data: NetworkData, workspaceId: string, device: string, port: string, warnings: string[]) {
  if (!normalize(port)) return ''
  const wanted = normalize(device)
  const objects = data.networkObjects.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
  const ports = objects.filter((item) => item.networkType === 'switch_port' || item.networkType === 'patch_port')
  const near = wanted ? ports.filter((item) => objects.some((parent) => parent.id === item.parentNetworkObjectId && [parent.id, parent.name].some((text) => text.toLowerCase() === wanted))) : ports
  if (wanted && !near.length) {
    // Port 24 of another device is a different port, so the cable stays out.
    warnings.push(`"${device}" has no documented ports in this workspace; the row is imported without its cable.`)
    return ''
  }
  return importReference(near.map((item) => ({ ...item, title: portName(objects, item) })), workspaceId, 'Port', port, warnings)
}

function vlanNumber(value: string, data: NetworkData, workspaceId: string, networkType: NetworkObjectType, warnings: string[]) {
  if (!value || /^(not documented|n\/?a|none|-)$/i.test(value)) return undefined
  const vlans = data.networkObjects.filter((item) => item.workspaceId === workspaceId && !item.archivedAt && item.networkType === 'vlan')
  const digits = /^(?:vlan[\s_-]*)?(\d+)$/i.exec(value)?.[1]
  if (digits) {
    if (networkType !== 'vlan' && !vlans.some((item) => item.vlanId === Number(digits))) warnings.push(`VLAN ${digits} is not documented in this workspace.`)
    return Number(digits)
  }
  const vlanId = vlans.find((item) => item.name.toLowerCase() === value.toLowerCase())?.vlanId
  if (!vlanId) warnings.push(`VLAN "${value}" is not a VLAN ID or a documented VLAN; the row is imported without it.`)
  return vlanId
}

function describedType(value: string, expected: NetworkObjectType) {
  const type = value.toLowerCase().replace(/[^a-z0-9]+/g, '_')
  return type && type !== expected ? value.toLowerCase().replaceAll('_', ' ') : ''
}

function networkStatus(value: string, warnings: string[]) {
  return knownStatus<NetworkObject['status']>(value, ['active', 'planned', 'deprecated', 'unknown'], {}, warnings)
}

function ipStatus(value: string, warnings: string[]) {
  return knownStatus<IpAddressRecord['status']>(value, ['used', 'reserved', 'available', 'unknown', 'conflict'], { 'in use': 'used', active: 'used', assigned: 'used', free: 'available' }, warnings)
}

function knownStatus<T extends string>(value: string, allowed: (T | 'unknown')[], synonyms: Record<string, T>, warnings: string[]): T | 'unknown' {
  const wanted = value.trim().toLowerCase()
  const match = allowed.find((item) => item === wanted) ?? synonyms[wanted]
  if (!match && wanted) warnings.push(`Status "${value}" is not known; the row is imported as unknown.`)
  return match ?? 'unknown'
}

const conflictLabels: Record<NetworkCsvImportType, string> = {
  vlans: 'This VLAN ID',
  subnets: 'This range',
  ip_records: 'This IP address',
  switch_ports: 'This port label',
  patch_ports: 'This port label',
  access_points: 'This MAC address',
  ssids: 'This SSID',
}

/** What two records of one kind cannot share without contradicting each other. */
function conflictKey(item: Draft): string {
  if (!item.networkType) return ipKey(item.ipAddress ?? '')
  if (item.networkType === 'vlan') return item.vlanId ? String(item.vlanId) : ''
  if (item.networkType === 'subnet') return rangeKey(item.cidr)
  if (item.networkType === 'access_point') return text(item.macAddress)
  if (item.networkType === 'ssid') return `${text(item.name)}|${item.siteId ?? ''}`
  return item.portLabel ? `${item.parentNetworkObjectId ?? ''}|${text(item.portLabel)}` : ''
}

/** Everything that tells a record apart; equal keys mean the file repeats a record that already exists. */
function identity(item: Draft) {
  if (!item.networkType) return [ipKey(item.ipAddress ?? ''), item.status, item.subnetId, item.linkedAssetId, item.linkedNetworkObjectId].map(text).join('|')
  return [item.networkType, item.name, item.vlanId, rangeKey(item.cidr), ipKey(item.ipAddress ?? ''), item.macAddress, item.portLabel, item.parentNetworkObjectId, item.siteId].map(text).join('|')
}

function rangeKey(cidr = '') {
  const range = parseCidr(cidr)
  return range ? `${range.family}:${range.start}/${range.prefix}` : text(cidr)
}

function text(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}

function previewName(draft: Draft) {
  return draft.networkType ? draft.name || draft.portLabel || draft.cidr || '' : draft.ipAddress ?? ''
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'record'
}
