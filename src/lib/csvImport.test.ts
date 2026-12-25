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
      'QA Secure Site,office,Test Street,Ops,admin password: Welkom2024!',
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

  it('prefers a mapped column over the standard column of the same field', () => {
    const csv = 'name,Device Label,ip,serial_number,Own serial,site_id,site,Building\nOld name,Mapped name,192.168.40.92,SN-OLD,SN-OWN,site-acme-hq,Nowhere,Warehouse Olen'
    const [asset] = applyCsvImport(data, 'ws-acme', 'assets', csv, 'generic', { mapping: { name: 'Device Label', serialNumber: 'Own serial', site: 'Building' } }).data.assets

    expect(asset).toMatchObject({ name: 'Mapped name', ipAddress: '192.168.40.92', serialNumber: 'SN-OWN', siteId: 'site-acme-wh' })
  })

  it('leaves a field empty when it must not be mapped', () => {
    const csv = 'name,serial,notes,type\nQA Scanner,SN-UNWANTED,Not for us,scanner'
    const [asset] = applyCsvImport(data, 'ws-acme', 'assets', csv, 'generic', { mapping: { serialNumber: '', notes: '' } }).data.assets

    expect(asset).toMatchObject({ name: 'QA Scanner', serialNumber: '', notes: '', assetType: 'scanner' })
  })

  it('keeps reading the standard columns when a mapped column is not in the file', () => {
    const [asset] = applyCsvImport(data, 'ws-acme', 'assets', 'name\nQA Scanner', 'generic', { mapping: { name: 'Device Label' } }).data.assets

    expect(asset.name).toBe('QA Scanner')
  })

  it('exposes import field definitions for the mapping editor', () => {
    const fields = getCsvImportFieldDefinitions('vendors')

    expect(fields.map((field) => field.key)).toContain('supportEmail')
    expect(fields.find((field) => field.key === 'name')?.required).toBe(true)
  })

  it('gives rows with the same name their own record', () => {
    const csv = [
      'name,assetType,serialNumber',
      'Dell P2419H,monitor,MON-1',
      'Dell P2419H,monitor,MON-2',
    ].join('\n')

    const result = applyCsvImport(data, 'ws-acme', 'assets', csv)
    const monitors = result.data.assets.filter((asset) => asset.name === 'Dell P2419H')

    expect(result.report.importedCount).toBe(2)
    expect(monitors.map((asset) => asset.serialNumber).sort()).toEqual(['MON-1', 'MON-2'])
    expect(new Set(monitors.map((asset) => asset.id)).size).toBe(2)
  })

  it('never reuses the id of a record that is already in the workspace', () => {
    const first = applyCsvImport(data, 'ws-acme', 'assets', 'name,serialNumber\nLoan laptop,LL-1').data
    const second = applyCsvImport(first, 'ws-acme', 'assets', 'name,serialNumber\nLoan laptop,LL-2').data
    const ids = second.assets.map((asset) => asset.id)

    expect(second.assets.filter((asset) => asset.name === 'Loan laptop')).toHaveLength(2)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('finds duplicates inside the file and names the row they repeat', () => {
    const csv = [
      'name,assetTag,serialNumber,ipAddress',
      'Scanner 1,TAG-1,SN-1,192.168.40.120',
      'Scanner 2,TAG-1,SN-2,192.168.40.121',
      'Scanner 3,TAG-3,SN-1,192.168.40.122',
      'Scanner 4,TAG-4,SN-4,192.168.40.120',
    ].join('\n')

    const preview = buildCsvImportPreview(data, 'ws-acme', 'assets', csv)

    expect(preview.rows.map((row) => row.status)).toEqual(['importable', 'skipped', 'skipped', 'importable'])
    expect(preview.rows[1].warnings).toContain('Asset tag already exists in row 2 of this file.')
    expect(preview.rows[2].warnings).toContain('Serial number already exists in row 2 of this file.')
    expect(preview.rows[3].warnings).toContain('IP address 192.168.40.120 is also used in row 2.')
    expect(applyCsvImport(data, 'ws-acme', 'assets', csv).report).toMatchObject({ importedCount: 2, skippedCount: 2 })
  })

  it('skips every row when the same file is imported again, also without tag or serial number', () => {
    const files: [Parameters<typeof applyCsvImport>[2], string][] = [
      ['assets', 'name,assetTag,serialNumber,ipAddress\nUPS basement,,,192.168.40.130\nUPS attic,,,192.168.40.131\nTagged,T-9,N/A,\nAlso tagged,T-10,N/A,'],
      ['users', 'displayName,username,email\nTemp worker,,\nNew hire,new.hire,new.hire@example.invalid'],
      ['sites', 'name,type\nBranch 1,office\nBranch 2,office'],
      ['locations', 'name,site,room\nPatch closet,Headquarters Geel,0.12\nPatch closet,Warehouse Olen,1.03'],
      ['services', 'name,purpose\nPayroll,Pays people'],
      ['vendors', 'name\nCopier company'],
    ]

    files.forEach(([type, csv]) => {
      const first = applyCsvImport(data, 'ws-acme', type, csv)
      const second = applyCsvImport(first.data, 'ws-acme', type, csv)
      const rowCount = csv.split('\n').length - 1
      expect([type, first.report.importedCount]).toEqual([type, rowCount])
      expect([type, second.report.importedCount, second.report.skippedCount]).toEqual([type, 0, rowCount])
    })
  })

  it('only imports a location with a site of this workspace', () => {
    const csv = [
      'name,site,floor,room,type,notes',
      'Attic,headquarters geel,3,3.01,Storage,Spare monitors',
      'Bridge,Atlantis,,,,',
      'Nowhere,,,,,',
      'Server Room,Headquarters Geel,,,,',
      'Server Room,Office Turnhout,,,,',
    ].join('\n')

    const { rows } = buildCsvImportPreview(data, 'ws-acme', 'locations', csv)
    const imported = applyCsvImport(data, 'ws-acme', 'locations', csv).data.locations.filter((item) => !data.locations.some((known) => known.id === item.id))

    expect(rows.map((row) => row.status)).toEqual(['importable', 'error', 'error', 'skipped', 'importable'])
    expect(rows[1].errors).toEqual(['Site "Atlantis" is not documented in this workspace; a location needs one documented site.'])
    expect(rows[2].errors).toEqual(['A location needs a site. Add a site column with a site of this workspace.'])
    expect(rows[3].warnings).toEqual(['Location name already exists at this site.'])
    // Office Turnhout also exists in another workspace.
    expect(imported.map((item) => [item.name, item.siteId])).toEqual([['Server Room', 'site-acme-ot'], ['Attic', 'site-acme-hq']])
    expect(imported[1]).toMatchObject({ workspaceId: 'ws-acme', type: 'Storage', floor: '3', room: '3.01', notes: 'Spare monitors' })
  })

  it('does not guess between two sites with the same name', () => {
    const twins = { ...data, sites: [...data.sites, { ...data.sites.find((item) => item.id === 'site-acme-hq')!, id: 'site-acme-hq2' }] }
    const byName = buildCsvImportPreview(twins, 'ws-acme', 'locations', 'name,site\nAttic,Headquarters Geel')
    const byId = applyCsvImport(twins, 'ws-acme', 'locations', 'name,siteId,site\nAttic,site-acme-hq2,Headquarters Geel')

    expect(byName.rows[0].errors).toEqual(['Site "Headquarters Geel" matches 2 records in this workspace; a location needs one documented site.'])
    expect(byId.data.locations[0]).toMatchObject({ name: 'Attic', siteId: 'site-acme-hq2' })
  })

  it('says which site, location, person or status it could not match', () => {
    const csv = [
      'name,status,site,location,assignedUser',
      'Lost laptop,on holiday,Atlantis,Room 0,nobody@example.invalid',
    ].join('\n')

    const [row] = buildCsvImportPreview(data, 'ws-acme', 'assets', csv).rows

    expect(row.status).toBe('importable')
    expect(row.warnings.join(' ')).toContain('Site "Atlantis" is not documented in this workspace')
    expect(row.warnings.join(' ')).toContain('Location "Room 0" is not documented in this workspace')
    expect(row.warnings.join(' ')).toContain('User "nobody@example.invalid" is not documented in this workspace')
    expect(row.warnings.join(' ')).toContain('Status "on holiday" is not known')
  })

  it.each([
    ['semicolons', 'name;assetTag;notes\nQA Semi;SEMI-1;"left; right, middle"'],
    ['tabs', 'name\tassetTag\tnotes\nQA Semi\tSEMI-1\t"left; right, middle"'],
    ['commas', 'name,assetTag,notes\nQA Semi,SEMI-1,"left; right, middle"'],
    ['an Excel separator line', 'sep=;\r\nname;assetTag;notes\r\nQA Semi;SEMI-1;"left; right, middle"\r\n'],
    ['a byte order mark and quoted headers', '\uFEFF"name","assetTag","notes"\r\n"QA Semi","SEMI-1","left; right, middle"\r\n'],
  ])('reads files separated by %s', (_label, csv) => {
    const asset = applyCsvImport(data, 'ws-acme', 'assets', csv).data.assets.find((item) => item.assetTag === 'SEMI-1')

    expect(asset).toMatchObject({ name: 'QA Semi', notes: 'left; right, middle' })
  })

  it('keeps an inch mark in an unquoted cell and rejects a quote that never closes', () => {
    const asset = applyCsvImport(data, 'ws-acme', 'assets', 'name,assetTag,model\nQA Screen,INCH-1,24" wide\nQA Other,INCH-2,x').data.assets.find((item) => item.assetTag === 'INCH-1')
    const broken = buildCsvImportPreview(data, 'ws-acme', 'assets', 'name,notes\nQA A,"never closed\nQA B,lost row')

    expect(asset?.model).toBe('24" wide')
    expect(broken.totalRows).toBe(0)
    expect(broken.warnings[0]).toContain('quote')
  })

  it('accepts notes that mention where a password is kept', () => {
    const csv = 'name,purpose,notes\nQA Vault,Keeps logins,The password is stored in the vault'
    const preview = buildCsvImportPreview(data, 'ws-acme', 'services', csv)

    expect(preview.rows[0].errors.join(' ')).not.toContain('before importing')
  })
})
