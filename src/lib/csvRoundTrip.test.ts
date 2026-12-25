import { describe, expect, it } from 'vitest'
import { applyCsvImport, buildCsvImportPreview, type CsvImportType } from './csvImport'
import { buildCsvTemplatePack, buildWorkspaceCsvExportPack } from './csvIntegrationPacks'
import { applyNetworkCsvImport, buildNetworkCsvImportPreview } from './networkCsvImport'
import type { NetworkCsvImportType } from './networkTypes'
import { createSeedData } from './repositorySeed'
import type { LocalFirstData } from '../types/dataContracts'

const types: CsvImportType[] = ['sites', 'locations', 'assets', 'users', 'services', 'vendors']
const networkTypes: [NetworkCsvImportType, string][] = [
  ['vlans', 'vlan'],
  ['subnets', 'subnet'],
  ['switch_ports', 'switch_port'],
  ['patch_ports', 'patch_port'],
  ['access_points', 'access_point'],
  ['ssids', 'ssid'],
]
const comparedFields: Record<CsvImportType, string[]> = {
  sites: ['name', 'type', 'address', 'primaryContact', 'notes'],
  locations: ['name', 'siteId', 'type', 'floor', 'room', 'notes'],
  assets: ['name', 'assetType', 'brand', 'model', 'serialNumber', 'assetTag', 'status', 'siteId', 'locationId', 'assignedUserId', 'ipAddress', 'macAddress', 'notes'],
  users: ['displayName', 'username', 'department', 'role', 'email', 'siteId', 'locationId', 'accessNotes', 'supportNotes'],
  services: ['name', 'purpose', 'criticality', 'owner', 'dependencies', 'escalation', 'notes'],
  vendors: ['name', 'vendorType', 'website', 'supportUrl', 'supportEmail', 'supportPhone', 'accountReference', 'notes'],
}

function file(pack: { files: { name: string; content: string }[] }, name: string) {
  const content = pack.files.find((item) => item.name === name)?.content
  if (!content) throw new Error(`${name} is missing`)
  return content
}

function comparable(items: { id: string; workspaceId: string }[], fields: string[]) {
  return items
    .filter((item) => item.workspaceId === 'ws-acme')
    .map((item) => Object.fromEntries(fields.map((field) => [field, (item as unknown as Record<string, unknown>)[field] ?? ''])))
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
}

describe('CSV round trip', () => {
  const data = createSeedData()

  it.each(types)('imports its own %s template', (type) => {
    const templates = buildCsvTemplatePack()
    // A location needs its site, so the site template goes first.
    const target = type === 'locations' ? applyCsvImport(data, 'ws-acme', 'sites', file(templates, 'sites_template.csv')).data : data
    const preview = buildCsvImportPreview(target, 'ws-acme', type, file(templates, `${type}_template.csv`))

    expect(preview.rows.flatMap((row) => row.errors)).toEqual([])
    expect(preview.importableRows).toBe(1)
  })

  it('imports its own network template', () => {
    const preview = buildNetworkCsvImportPreview(data, 'ws-acme', 'vlans', file(buildCsvTemplatePack(), 'network_objects_template.csv'))

    expect(preview.errors).toEqual([])
    expect(preview.importableRows).toBe(1)
  })

  it.each(types)('keeps exported %s intact when they are imported into an emptied list', (type) => {
    const emptied = { ...data, [type]: data[type].filter((item) => item.workspaceId !== 'ws-acme') } as LocalFirstData
    // Sites stay available: assets and users refer to them by name.
    const result = applyCsvImport(emptied, 'ws-acme', type, file(buildWorkspaceCsvExportPack(data, 'ws-acme'), `${type}.csv`))

    expect(result.report.errorCount).toBe(0)
    expect(comparable(result.data[type], comparedFields[type])).toEqual(comparable(data[type], comparedFields[type]))
  })

  it.each(types)('skips exported %s that are still in the workspace', (type) => {
    const result = applyCsvImport(data, 'ws-acme', type, file(buildWorkspaceCsvExportPack(data, 'ws-acme'), `${type}.csv`))

    expect(result.report.importedCount).toBe(0)
    expect(result.data[type]).toHaveLength(data[type].length)
  })

  it('places assets by name when the export goes to another workspace', () => {
    const target: LocalFirstData = {
      ...data,
      assets: data.assets.filter((item) => item.workspaceId !== 'ws-acme'),
      sites: data.sites.map((item) => item.workspaceId === 'ws-acme' ? { ...item, id: `new-${item.id}` } : item),
      locations: data.locations.map((item) => item.workspaceId === 'ws-acme' ? { ...item, id: `new-${item.id}`, siteId: `new-${item.siteId}` } : item),
    }
    const result = applyCsvImport(target, 'ws-acme', 'assets', file(buildWorkspaceCsvExportPack(data, 'ws-acme'), 'assets.csv'))
    const printer = data.assets.find((item) => item.name === 'LP-MAG-02')!

    expect(result.data.assets.find((item) => item.name === 'LP-MAG-02')).toMatchObject({ siteId: `new-${printer.siteId}`, locationId: `new-${printer.locationId}` })
  })

  it('leaves no spreadsheet apostrophe behind in phone numbers', () => {
    const csv = file(buildWorkspaceCsvExportPack(data, 'ws-acme'), 'vendors.csv')
    const result = applyCsvImport({ ...data, vendors: [] }, 'ws-acme', 'vendors', csv)

    expect(csv).toContain("'+32")
    expect(result.data.vendors.map((item) => item.supportPhone).filter(Boolean).every((phone) => phone.startsWith('+32'))).toBe(true)
  })

  it.each(networkTypes)('keeps exported %s intact', (importType, networkType) => {
    const csv = file(buildWorkspaceCsvExportPack(data, 'ws-acme'), 'network_objects.csv')
    const originals = data.networkObjects.filter((item) => item.workspaceId === 'ws-acme' && item.networkType === networkType)
    const emptied = { ...data, networkObjects: data.networkObjects.filter((item) => !originals.includes(item)) }
    const result = applyNetworkCsvImport(emptied, 'ws-acme', importType, csv)
    const fields = ['name', 'networkType', 'status', 'vlanId', 'cidr', 'gateway', 'dnsName', 'ipAddress', 'macAddress', 'portLabel', 'siteId', 'locationId', 'parentNetworkObjectId', 'description', 'notes']

    expect(result.report.importedCount).toBe(originals.length)
    expect(comparable(result.data.networkObjects.filter((item) => item.networkType === networkType), fields)).toEqual(comparable(originals, fields))
  })

  it('keeps exported IP records intact', () => {
    const subnet = data.networkObjects.find((item) => item.workspaceId === 'ws-acme' && item.networkType === 'subnet')!
    const withRecords = createSeedData({
      ipAddressRecords: [{ id: 'ip-a', workspaceId: 'ws-acme', ipAddress: '192.168.40.22', status: 'reserved', subnetId: subnet.id, linkedAssetId: 'ast-acme-lpmag02', linkedServiceIds: ['srv-acme-print'], notes: 'Label printer' }],
    })
    const csv = file(buildWorkspaceCsvExportPack(withRecords, 'ws-acme'), 'ip_records.csv')
    const [record] = applyNetworkCsvImport({ ...withRecords, ipAddressRecords: [] }, 'ws-acme', 'ip_records', csv).data.ipAddressRecords

    expect(record).toMatchObject({ ipAddress: '192.168.40.22', status: 'reserved', subnetId: subnet.id, linkedAssetId: 'ast-acme-lpmag02', linkedServiceIds: ['srv-acme-print'], notes: 'Label printer' })
  })
})
