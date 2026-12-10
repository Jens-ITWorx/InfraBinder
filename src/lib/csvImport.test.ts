import { describe, expect, it } from 'vitest'
import { applyCsvImport, buildCsvImportPreview, buildCsvMappingSuggestions, getCsvImportFieldDefinitions, getImportSourceHeaders } from './csvImport'
import type { LocalFirstData } from '../types/dataContracts'
import {
  initialAssets,
  initialCaptureNotes,
  initialContracts,
  initialDocuments,
  initialKnownIssues,
  initialLicenses,
  initialLocations,
  initialNetworkObjects,
  initialProcedures,
  initialSavedViews,
  initialServices,
  initialSites,
  initialTags,
  initialTemplates,
  initialUsers,
  initialVendors,
  initialWorkspaces,
} from '../data/mockData'

const data: LocalFirstData = {
  workspaces: initialWorkspaces,
  sites: initialSites,
  locations: initialLocations,
  users: initialUsers,
  assets: initialAssets,
  services: initialServices,
  procedures: initialProcedures,
  procedureRuns: [],
  commandSnippets: [],
  knownIssues: initialKnownIssues,
  vendors: initialVendors,
  licenses: initialLicenses,
  contracts: initialContracts,
  networkObjects: initialNetworkObjects,
  ipAddressRecords: [],
  racks: [],
  rackUnits: [],
  captureNotes: initialCaptureNotes,
  attachments: [],
  documents: initialDocuments,
  documentVersions: [],
  templates: initialTemplates,
  packExports: [],
  auditEvents: [],
  tags: initialTags,
  savedViews: initialSavedViews,
}

describe('CSV import', () => {
  it('previews importable rows, duplicate rows and validation errors', () => {
    const csv = [
      'name,assetType,assetTag,serialNumber,ipAddress,notes',
      'QA Spare Scanner,scanner,QA-SCAN-01,SN-QA-01,192.168.40.88,Warehouse spare',
      'Existing Printer,printer,AST-ACME-1082,SN-DUP,192.168.40.89,Duplicate tag',
      'Bad IP,printer,QA-BAD,SN-BAD,999.999.999.999,Bad address',
    ].join('\n')

    const preview = buildCsvImportPreview(data, 'ws-acme', 'assets', csv)

    expect(preview.totalRows).toBe(3)
    expect(preview.importableRows).toBe(1)
    expect(preview.skippedRows).toBe(1)
    expect(preview.errorRows).toBe(1)
    expect(preview.rows[1].warnings.join(' ')).toContain('Asset tag already exists')
  })

  it('imports only valid new rows into the active workspace', () => {
    const csv = [
      'name,assetType,assetTag,serialNumber,ipAddress,notes',
      'QA Spare Scanner,scanner,QA-SCAN-01,SN-QA-01,192.168.40.88,Warehouse spare',
      'Nova Leak Attempt,scanner,QA-NOVA,SN-QA-NOVA,192.168.40.89,Should stay ACME scoped',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv)

    expect(result.report.importedCount).toBe(2)
    expect(result.data.assets.some((asset) => asset.name === 'QA Spare Scanner' && asset.workspaceId === 'ws-acme')).toBe(true)
    expect(result.data.assets.some((asset) => asset.name === 'Nova Leak Attempt' && asset.workspaceId === 'ws-nova')).toBe(false)
    expect(result.data.auditEvents.at(-1)?.summary).toContain('CSV import completed')
  })

  it('rejects secret-like free text before import', () => {
    const csv = [
      'name,type,address,primaryContact,notes',
      'QA Secure Site,office,Test Street,Ops,contains api key reference',
    ].join('\n')

    const preview = buildCsvImportPreview(data, 'ws-acme', 'sites', csv)

    expect(preview.importableRows).toBe(0)
    expect(preview.errorRows).toBe(1)
    expect(preview.rows[0].errors.join(' ')).toContain('Remove password')
  })

  it('maps Snipe-IT asset CSV exports into assets', () => {
    const csv = [
      'Asset Name,Asset Tag,Serial,Manufacturer,Model,Status,Location,Notes',
      'QA Snipe Laptop,SNIPE-100,SNIPE-SN-100,Dell,Latitude 5450,Ready to Deploy,Warehouse Zone B,Imported from Snipe-IT CSV',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv, 'snipe_it_assets')
    const asset = result.data.assets.find((item) => item.assetTag === 'SNIPE-100')

    expect(result.report.importType).toBe('assets')
    expect(result.report.profile).toBe('snipe_it_assets')
    expect(asset?.name).toBe('QA Snipe Laptop')
    expect(asset?.brand).toBe('Dell')
    expect(asset?.serialNumber).toBe('SNIPE-SN-100')
    expect(asset?.workspaceId).toBe('ws-acme')
  })

  it('maps Microsoft Entra user CSV exports into users', () => {
    const csv = [
      'Display Name,User Principal Name,Mail,Department,Job Title,Office Location,Account Enabled',
      'QA Entra User,qa.entra@example.invalid,qa.entra@example.invalid,Operations,Dispatcher,Warehouse,true',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv, 'entra_users')
    const user = result.data.users.find((item) => item.username === 'qa.entra@example.invalid')

    expect(result.report.importType).toBe('users')
    expect(user?.displayName).toBe('QA Entra User')
    expect(user?.role).toBe('Dispatcher')
    expect(user?.supportNotes).toContain('Account enabled: true')
  })

  it('maps Intune device CSV exports into assets', () => {
    const csv = [
      'Device Name,Serial Number,Manufacturer,Model,Primary User UPN,Compliance State,OS Version',
      'QA-INTUNE-01,INTUNE-SN-01,Microsoft,Surface Laptop,magazijn.supervisor@acme.invalid,compliant,Windows 11 23H2',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'users', csv, 'intune_devices')
    const asset = result.data.assets.find((item) => item.name === 'QA-INTUNE-01')

    expect(result.report.importType).toBe('assets')
    expect(asset?.brand).toBe('Microsoft')
    expect(asset?.serialNumber).toBe('INTUNE-SN-01')
    expect(asset?.notes).toContain('Compliance: compliant')
    expect(asset?.notes).toContain('OS version: Windows 11 23H2')
  })

  it('maps NetBox site CSV exports into sites', () => {
    const csv = [
      'Name,Slug,Status,Region,Tenant,Physical Address,Description',
      'QA NetBox DC,qa-netbox-dc,active,BE,Infra Team,Datacenter street 1,Imported NetBox site',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv, 'netbox_sites')
    const site = result.data.sites.find((item) => item.name === 'QA NetBox DC')

    expect(result.report.importType).toBe('sites')
    expect(site?.type).toBe('active')
    expect(site?.address).toBe('Datacenter street 1')
    expect(site?.notes).toContain('NetBox slug: qa-netbox-dc')
  })

  it('maps Unraid container CSV exports into services', () => {
    const csv = [
      'Name,Image,Status,Ports,Stack,Description',
      'qa-paperless,ghcr.io/paperless-ngx/paperless-ngx:latest,running,8010:8000,docs,Document processing container reference',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv, 'unraid_containers')
    const service = result.data.services.find((item) => item.name === 'qa-paperless')

    expect(result.report.importType).toBe('services')
    expect(service?.purpose).toContain('Container reference')
    expect(service?.dependencies).toContain('ghcr.io/paperless-ngx/paperless-ngx:latest')
    expect(service?.notes).toContain('Ports: 8010:8000')
  })

  it('maps Nginx Proxy Manager host CSV exports into services', () => {
    const csv = [
      'Domain Names,Forward Host,Certificate,Access List,Enabled,Description',
      'docs.example.invalid,192.0.2.20:8080,LE docs.example.invalid,VPN only,true,Documentation reverse proxy',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv, 'nginx_proxy_hosts')
    const service = result.data.services.find((item) => item.name === 'docs.example.invalid')

    expect(result.report.importType).toBe('services')
    expect(service?.purpose).toContain('Reverse proxy reference')
    expect(service?.dependencies).toContain('192.0.2.20:8080')
    expect(service?.notes).toContain('Access list: VPN only')
  })

  it('maps Uptime Kuma monitor CSV exports into services', () => {
    const csv = [
      'Name,Type,URL,Status,Interval,Description',
      'QA Docs Monitor,http,https://docs.example.invalid,up,60,Reference monitor only',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv, 'uptime_kuma_monitors')
    const service = result.data.services.find((item) => item.name === 'QA Docs Monitor')

    expect(result.report.importType).toBe('services')
    expect(service?.purpose).toContain('Monitoring reference')
    expect(service?.notes).toContain('Monitor type: http')
  })

  it('maps JSON array exports through source profiles', () => {
    const json = JSON.stringify([
      {
        domain_names: 'json.example.invalid',
        forward_host: '192.0.2.30:8080',
        certificate_name: 'LE json.example.invalid',
        access_list: 'VPN only',
        enabled: true,
      },
    ])

    const result = applyCsvImport(data, 'ws-acme', 'assets', json, 'nginx_proxy_hosts')
    const service = result.data.services.find((item) => item.name === 'json.example.invalid')

    expect(result.report.importedCount).toBe(1)
    expect(service?.purpose).toContain('192.0.2.30:8080')
    expect(service?.notes).toContain('Enabled: true')
  })

  it('maps wrapped JSON exports through known array properties', () => {
    const json = JSON.stringify({
      monitors: [
        {
          name: 'JSON Kuma Monitor',
          type: 'http',
          url: 'https://json.example.invalid',
          status: 'up',
          interval: 60,
        },
      ],
    })

    const preview = buildCsvImportPreview(data, 'ws-acme', 'services', json, 'uptime_kuma_monitors')
    const result = applyCsvImport(data, 'ws-acme', 'services', json, 'uptime_kuma_monitors')

    expect(preview.importableRows).toBe(1)
    expect(result.data.services.some((item) => item.name === 'JSON Kuma Monitor')).toBe(true)
  })

  it('reports invalid JSON as a preview warning instead of throwing', () => {
    const preview = buildCsvImportPreview(data, 'ws-acme', 'services', '{"monitors": [', 'uptime_kuma_monitors')

    expect(preview.totalRows).toBe(0)
    expect(preview.warnings[0]).toContain('Could not parse CSV/JSON input')
  })

  it('detects source headers from unusual CSV exports for manual mapping', () => {
    const csv = [
      'Device Label,Kind,Inventory Code,Serial ID,IPv4,Support Memo',
      'QA Mapped Scanner,scanner,MAP-001,MAP-SN-001,192.168.40.91,Imported through custom mapping',
    ].join('\n')

    expect(getImportSourceHeaders(csv)).toEqual(['device_label', 'kind', 'inventory_code', 'serial_id', 'ipv4', 'support_memo'])
  })

  it('suggests likely field mappings from source headers', () => {
    const suggestions = buildCsvMappingSuggestions(['Device Label', 'Serial ID', 'IPv4'], 'assets')

    expect(suggestions.name).toBe('device_label')
    expect(suggestions.serialNumber).toBe('serial_id')
    expect(suggestions.ipAddress).toBe('ipv4')
  })

  it('applies manual field mapping before preview and import', () => {
    const csv = [
      'Device Label,Kind,Inventory Code,Serial ID,IPv4,Support Memo',
      'QA Mapped Scanner,scanner,MAP-001,MAP-SN-001,192.168.40.91,Imported through custom mapping',
    ].join('\n')
    const mapping = {
      name: 'Device Label',
      assetType: 'Kind',
      assetTag: 'Inventory Code',
      serialNumber: 'Serial ID',
      ipAddress: 'IPv4',
      notes: 'Support Memo',
    }

    const preview = buildCsvImportPreview(data, 'ws-acme', 'assets', csv, 'generic', { mapping })
    const result = applyCsvImport(data, 'ws-acme', 'assets', csv, 'generic', { mapping })
    const asset = result.data.assets.find((item) => item.assetTag === 'MAP-001')

    expect(preview.importableRows).toBe(1)
    expect(result.report.importedCount).toBe(1)
    expect(asset?.name).toBe('QA Mapped Scanner')
    expect(asset?.serialNumber).toBe('MAP-SN-001')
    expect(asset?.workspaceId).toBe('ws-acme')
  })

  it('exposes import field definitions for the mapping editor', () => {
    const fields = getCsvImportFieldDefinitions('vendors')

    expect(fields.map((field) => field.key)).toContain('supportEmail')
    expect(fields.find((field) => field.key === 'name')?.required).toBe(true)
  })
})
