import { describe, expect, it } from 'vitest'
import type { Attachment, CaptureNote } from '../types'
import { buildDocumentationPack, hydrateDocumentationPackAttachmentFiles, parsePackJsonFile, type DocumentationPack, type DocumentationPackIncludeSettings } from './documentationPacks'
import type { BackupPayload } from './importExportTypes'
import { createSeedData } from './repositorySeed'

const at = '2026-07-01T08:00:00.000Z'
const all: DocumentationPackIncludeSettings = {
  includeAssets: true, includeServices: true, includeKnownIssues: true, includeAttachmentsMetadata: true, includeNetwork: true, includeVendorsLicensesContracts: true, includeMissingInfo: true, includeReviewLifecycle: true,
}

function attachment(id: string, linkedObjectId: string): Attachment {
  return { id, workspaceId: 'ws-acme', linkedObjectType: 'asset', linkedObjectId, fileName: `${id}.txt`, fileType: 'text/plain', fileSize: 4, description: `File ${id}`, category: 'other', storageRef: `attachment:${id}`, blobDataUrl: 'data:text/plain;base64,ZmFrZQ==', createdAt: at, updatedAt: at }
}

function capture(id: string, linkedObjectIds: string[]): CaptureNote {
  return { id, workspaceId: 'ws-acme', title: id, rawText: `Raw text of ${id}`, captureType: 'raw_note', status: 'inbox', linkedObjectIds, createdAt: at, updatedAt: at }
}

/** Two sites that share the workspace: everything on "south" must stay out of a pack about the warehouse. */
function twoSites() {
  const seed = createSeedData()
  const asset = seed.assets.find((item) => item.id === 'ast-acme-lpmag02')!
  const issue = seed.knownIssues.find((item) => item.workspaceId === 'ws-acme')!
  const contract = seed.contracts.find((item) => item.workspaceId === 'ws-acme')!
  const license = seed.licenses.find((item) => item.workspaceId === 'ws-acme')!
  const vendor = seed.vendors.find((item) => item.workspaceId === 'ws-acme')!
  const network = seed.networkObjects.find((item) => item.workspaceId === 'ws-acme' && item.networkType === 'switch')!
  const site = seed.sites.find((item) => item.id === 'site-acme-wh')!
  return createSeedData({
    sites: [...seed.sites, { ...site, id: 'site-south', name: 'South Depot', notes: 'South site note', assetIds: [], serviceIds: [] }],
    locations: [...seed.locations, { ...seed.locations[0], id: 'loc-south', workspaceId: 'ws-acme', siteId: 'site-south', name: 'South Room', notes: 'South room note', assetIds: [], serviceIds: [], knownIssueIds: [], procedureIds: [] }],
    assets: [...seed.assets.map((item) => item.id === asset.id ? { ...item, notes: 'Warehouse printer note', assignedUserId: seed.users.find((user) => user.workspaceId === 'ws-acme')!.id } : item),
      { ...asset, id: 'ast-south', name: 'SOUTH-PRINTER', siteId: 'site-south', locationId: 'loc-south', serialNumber: '', serviceIds: [], procedureIds: [], knownIssueIds: ['issue-south'], notes: 'South asset note' }],
    knownIssues: [...seed.knownIssues, { ...issue, id: 'issue-south', title: 'South issue', linkedObjectIds: ['ast-south', 'srv-acme-print'], procedureIds: [] }],
    vendors: [...seed.vendors, { ...vendor, id: 'ven-south', name: 'South Vendor', supportEmail: '', supportPhone: '', supportUrl: '', linkedAssetIds: ['ast-south'], linkedServiceIds: [], linkedContractIds: [] }],
    contracts: [...seed.contracts.map((item) => ({ ...item, notes: `Contract note ${item.id}` })), { ...contract, id: 'con-south', name: 'South Contract', vendorId: 'ven-south', supportLevel: '', linkedAssetIds: ['ast-south'], linkedServiceIds: [], documentAttachmentIds: [] }],
    licenses: [...seed.licenses, { ...license, id: 'lic-south', name: 'South License', vendorId: '', licenseLocation: '', assignedUserIds: [], linkedAssetIds: ['ast-south'], linkedServiceIds: [] }],
    networkObjects: [...seed.networkObjects, { ...network, id: 'net-south', name: 'SOUTH-SWITCH', siteId: 'site-south', locationId: '', linkedAssetIds: [], linkedServiceIds: [], linkedLocationIds: [] }],
    captureNotes: [capture('capture-warehouse', ['ast-acme-lpmag02']), capture('capture-south', ['ast-south']), capture('capture-unlinked', [])],
    attachments: [attachment('att-warehouse', 'ast-acme-lpmag02'), attachment('att-south', 'ast-south')],
  })
}

const text = (pack: DocumentationPack) => pack.files.map((file) => file.content).join('\n')
const file = (pack: DocumentationPack, name: string) => pack.files.find((item) => item.name === name)?.content ?? ''

describe('scoped documentation packs', () => {
  const data = twoSites()

  it('keeps everything of another site out of a site handover pack', () => {
    const pack = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'site-handover', siteId: 'site-acme-wh' }, at)
    for (const foreign of ['South', 'SOUTH', 'capture-south', 'capture-unlinked', 'att-south']) expect(text(pack), foreign).not.toContain(foreign)
    expect(text(pack)).toContain('LP-MAG-02')
    expect(file(pack, '07_site_handover.md')).toContain('Raw text of capture-warehouse')
    expect(pack.binaryFiles.map((item) => item.name)).toEqual(['attachments/att-warehouse_att-warehouse.txt'])
  })

  it('counts and lists only the gaps, captures, contracts and licenses of the site', () => {
    const south = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'site-handover', siteId: 'site-south' }, at)
    const gaps = file(south, '06_site_missing_information.md').split('\n').filter((line) => line.startsWith('- ['))
    expect(gaps.length).toBeGreaterThan(0)
    expect(gaps.every((line) => /south/i.test(line)), gaps.join('\n')).toBe(true)
    expect(file(south, '07_site_handover.md')).toContain(`Missing information items: ${gaps.length}`)
    expect(file(south, '07_site_handover.md')).toContain('Open capture notes: 1')
    for (const own of ['South Contract', 'South License', 'South Vendor', 'SOUTH-SWITCH', 'South room note', 'South site note', 'South asset note']) expect(text(south), own).toContain(own)
    expect(text(south)).not.toContain('Zebra warehouse support')
  })

  it('keeps unrelated records out of a service runbook pack', () => {
    const pack = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'service-runbook', serviceId: 'srv-acme-print' }, at)
    expect(text(pack)).toContain('Printing')
    expect(text(pack)).not.toContain('capture-unlinked')
    expect(file(pack, '06_missing_information.md')).not.toMatch(/FW-ACME-01|Backup/)
  })

  it('never documents another site or service when none is selected', () => {
    const site = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'site-handover' }, at)
    const service = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'service-runbook', serviceId: 'gone' }, at)
    expect(file(site, '01_site_overview.md')).toContain('No site selected')
    expect(file(service, '01_service_description.md')).toContain('No service selected')
    expect(text(site)).not.toContain('LP-MAG-02')
    expect(text(service)).not.toContain('LP-MAG-02')
  })

  it('hydrates only the attachment files that belong to the pack', async () => {
    const pack = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'site-handover', siteId: 'site-acme-wh' }, at)
    const hydrated = await hydrateDocumentationPackAttachmentFiles(pack)
    expect(hydrated.binaryFiles.map((item) => item.name)).toEqual(['attachments/att-warehouse_att-warehouse.txt'])
    const missing = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'missing-information' }, at)
    expect((await hydrateDocumentationPackAttachmentFiles(missing)).binaryFiles).toEqual([])
  })
})

describe('documentation pack include settings', () => {
  const data = twoSites()
  const exported = (settings: Partial<DocumentationPackIncludeSettings>) => {
    const pack = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'full-workspace', includeSettings: { ...all, ...settings } }, at)
    return { pack, json: (parsePackJsonFile(pack, 'data_export.json') as BackupPayload).data }
  }

  it('applies every toggle to data_export.json as well', () => {
    expect(exported({}).json.assets.length).toBeGreaterThan(0)
    expect(exported({ includeAssets: false }).json.assets).toEqual([])
    expect(exported({ includeServices: false }).json.services).toEqual([])
    expect(exported({ includeKnownIssues: false }).json.knownIssues).toEqual([])
    expect(exported({ includeAttachmentsMetadata: false }).json.attachments).toEqual([])
    const network = exported({ includeNetwork: false }).json
    expect([network.networkObjects, network.ipAddressRecords, network.racks, network.rackUnits]).toEqual([[], [], [], []])
    const suppliers = exported({ includeVendorsLicensesContracts: false }).json
    expect([suppliers.vendors, suppliers.licenses, suppliers.contracts]).toEqual([[], [], []])
    expect(exported({ includeMissingInfo: false }).json.assets.every((item) => !item.missingFields?.length)).toBe(true)
    expect(JSON.stringify(exported({ includeReviewLifecycle: false }).json.assets)).not.toMatch(/reviewStatus|lastReviewedAt|nextReviewAt/)
  })

  it('leaves no trace of a switched-off section in the other files, captures or attachments', () => {
    const { pack } = exported({ includeAssets: false, includeKnownIssues: false, includeAttachmentsMetadata: false })
    expect(text(pack)).not.toMatch(/SOUTH-PRINTER|South issue|Raw text of capture-warehouse/)
    expect(text(pack)).toContain('Left out by the pack template: assets, known issues, attachments')
    expect(file(pack, '01_workspace_overview.md')).not.toContain('Assets: 0')
    expect(pack.binaryFiles).toEqual([])
    expect(text(exported({ includeReviewLifecycle: false }).pack)).not.toContain('Review status')
  })

  it('does not report a hidden link as missing documentation', () => {
    const linked = { ...data, networkObjects: data.networkObjects.map((item) => item.id === 'net-acme-swmag01-p24' ? { ...item, linkedAssetIds: ['ast-acme-lpmag02'], linkedLocationIds: [], linkedServiceIds: ['srv-acme-print'] } : item) }
    const pack = (settings: Partial<DocumentationPackIncludeSettings>) => buildDocumentationPack(linked, { workspaceId: 'ws-acme', packType: 'full-workspace', includeSettings: { ...all, ...settings } }, at)
    const withoutAssets = pack({ includeAssets: false })
    const ports = file(withoutAssets, '17_switches_ports.md')

    expect(file(pack({}), '17_switches_ports.md')).toContain('| Asset |')
    expect(ports).not.toMatch(/SW-MAG-01 24: Linked asset or location/)
    expect(ports).not.toMatch(/\| Asset|Asset \/ label|Rack Position Gaps|- Assets:/)
    expect(file(withoutAssets, '20_ip_registry.md')).not.toContain('- Asset:')
    expect(file(pack({ includeServices: false }), '17_switches_ports.md')).not.toContain('- Services:')
    expect(file(pack({ includeVendorsLicensesContracts: false }), '19_firewalls_internet.md')).not.toMatch(/- (Vendors|Contracts):/)
    expect(file(pack({ includeKnownIssues: false }), '17_switches_ports.md')).not.toContain('- Known issues:')
    expect(file(pack({ includeAssets: false, includeServices: false, includeNetwork: false }), '07_known_issues.md')).not.toContain('Linked objects: None')
  })

  it('prints no gap columns or lists when missing information is switched off', () => {
    const { pack } = exported({ includeMissingInfo: false })
    expect(file(pack, '17_switches_ports.md')).toContain('Switch Port Matrix')
    expect(text(pack)).not.toMatch(/Missing info|Missing Port Labels|Missing Patch Labels|Rack Position Gaps|VLANs Without Subnets|IP Records Without Valid Subnet/)
    expect(file(exported({ includeReviewLifecycle: false }).pack, '17_switches_ports.md')).not.toContain('| Review |')
  })

  it('drops rack position gaps with the assets as well as with the network', () => {
    const rackGap = (settings: Partial<DocumentationPackIncludeSettings>) => file(exported(settings).pack, '08_missing_information.md').includes('Rack position')
    expect([rackGap({}), rackGap({ includeAssets: false }), rackGap({ includeNetwork: false })]).toEqual([true, false, false])
  })

  it('honours the toggles in scoped packs and says so in the file', () => {
    const pack = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'site-handover', siteId: 'site-acme-wh', includeSettings: { ...all, includeAssets: false } }, at)
    expect(file(pack, '02_site_assets.md')).toContain('switched off in the selected pack template')
    expect(text(pack)).not.toContain('LP-MAG-02')
  })
})

describe('documentation pack completeness', () => {
  it('prints the notes people stored', () => {
    const data = twoSites()
    const pack = buildDocumentationPack(data, { workspaceId: 'ws-acme', packType: 'full-workspace' }, at)
    const user = data.users.find((item) => item.workspaceId === 'ws-acme')!
    expect(file(pack, '04_assets.md')).toContain('Notes: Warehouse printer note')
    expect(file(pack, '04_assets.md')).toContain(`Assigned user: ${user.displayName}`)
    expect(file(pack, '02_sites.md')).toContain('South room note')
    expect(file(pack, '03_users.md')).toContain(user.accessNotes)
    for (const asset of data.assets.filter((item) => item.workspaceId === 'ws-acme' && item.notes)) expect(file(pack, '04_assets.md')).toContain(asset.notes)
    for (const license of data.licenses.filter((item) => item.workspaceId === 'ws-acme')) expect(file(pack, '12_licenses.md')).toContain(license.notes)
    for (const contract of data.contracts.filter((item) => item.workspaceId === 'ws-acme')) expect(file(pack, '13_contracts.md')).toContain(contract.notes)
  })
})
