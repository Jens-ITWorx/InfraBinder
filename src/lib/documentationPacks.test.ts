import { describe, expect, it } from 'vitest'
import { strFromU8, unzipSync } from 'fflate'
import { createSeedData } from './repositorySeed'
import type { LocalFirstData } from './repository'
import {
  buildDocumentationPack,
  getPackFileNames,
  parsePackJsonFile,
  type DocumentationPackIncludeSettings,
  type DocumentationPackOptions,
} from './documentationPacks'
import { buildDocumentationPackZip } from './documentationPackZip'
import { buildStaticDocumentationSite } from './staticSiteExport'

const data = createSeedData()
type WorkspaceExport = { meta: { scope: string }; data: LocalFirstData }

describe('documentation pack generation', () => {
  it('generates the full workspace manifest with the expected filenames and valid JSON export', () => {
    const pack = buildDocumentationPack(data, {
      workspaceId: 'ws-acme',
      packType: 'full-workspace',
    })

    expect(getPackFileNames(pack)).toEqual([
      '01_workspace_overview.md',
      '02_sites.md',
      '03_users.md',
      '04_assets.md',
      '05_services.md',
      '06_procedures.md',
      '07_known_issues.md',
      '08_missing_information.md',
      '09_handover.md',
      '10_attachments.md',
      '11_vendors.md',
      '12_licenses.md',
      '13_contracts.md',
      '14_renewals.md',
      '15_network_overview.md',
      '16_vlans_subnets.md',
      '17_switches_ports.md',
      '18_wifi_access_points.md',
      '19_firewalls_internet.md',
      '20_ip_registry.md',
      '21_subnet_vlan_usage.md',
      '22_saved_documents.md',
      '23_pack_history.md',
      '24_tags.md',
      '25_saved_views.md',
      '26_procedure_runs.md',
      '27_command_library.md',
      '28_procedure_review_policies.md',
      'data_export.json',
    ])

    const exported = parsePackJsonFile(pack, 'data_export.json') as WorkspaceExport
    expect(exported.meta.scope).toBe('workspace')
    expect(exported.data.workspaces.map((workspace) => workspace.id)).toEqual(['ws-acme'])
    expect(exported.data.assets.every((asset) => asset.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.commandSnippets.every((snippet) => snippet.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.vendors.every((vendor) => vendor.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.licenses.every((license) => license.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.contracts.every((contract) => contract.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.networkObjects.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.ipAddressRecords.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.tags.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.savedViews.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(exported.data.procedureRuns.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
  })

  it('adds a procedure review policy report to full workspace packs', () => {
    const pack = buildDocumentationPack(data, {
      workspaceId: 'ws-acme',
      packType: 'full-workspace',
    }, '2026-06-28T08:00:00.000Z')

    const report = pack.files.find((file) => file.name === '28_procedure_review_policies.md')?.content ?? ''
    expect(report).toContain('Procedure Review Policies')
    expect(report).toContain('Critical operations')
    expect(report).toContain('Backup Status Check')
    expect(report).not.toContain('Nova Accountancy')
  })

  it('filters a site handover pack to one site inside the active workspace', () => {
    const options: DocumentationPackOptions = {
      workspaceId: 'ws-acme',
      packType: 'site-handover',
      siteId: 'site-acme-wh',
    }
    const pack = buildDocumentationPack(data, options)

    expect(getPackFileNames(pack)).toEqual([
      '01_site_overview.md',
      '02_site_assets.md',
      '03_site_services.md',
      '04_site_known_issues.md',
      '05_site_procedures.md',
      '06_site_missing_information.md',
      '07_site_handover.md',
    ])
    expect(pack.scopeLabel).toContain('Warehouse Olen')
    expect(pack.files.find((file) => file.name === '02_site_assets.md')?.content).toContain('LP-MAG-02')
    expect(pack.files.find((file) => file.name === '02_site_assets.md')?.content).not.toContain('Sarah M.')
  })

  it('filters a service runbook pack to one service inside the active workspace', () => {
    const pack = buildDocumentationPack(data, {
      workspaceId: 'ws-acme',
      packType: 'service-runbook',
      serviceId: 'srv-acme-print',
    })

    expect(getPackFileNames(pack)).toEqual([
      '01_service_description.md',
      '02_related_assets.md',
      '03_procedures.md',
      '04_known_issues.md',
      '05_escalation.md',
      '06_missing_information.md',
    ])
    expect(pack.files.find((file) => file.name === '01_service_description.md')?.content).toContain('Printing')
    expect(pack.files.some((file) => file.content.includes('Nova Accountancy'))).toBe(false)
  })

  it('generates a missing information pack with only active workspace data', () => {
    const pack = buildDocumentationPack(data, {
      workspaceId: 'ws-nova',
      packType: 'missing-information',
    })

    expect(getPackFileNames(pack)).toEqual([
      '01_missing_information_summary.md',
      '02_assets_missing_info.md',
      '03_services_missing_info.md',
      '04_procedures_missing_info.md',
      '05_recommended_next_actions.md',
    ])
    expect(pack.files.every((file) => !file.content.includes('ACME Logistics'))).toBe(true)
    expect(pack.files[0].content).toContain('Data source: local-first browser data')
  })

  it('creates a readable ZIP with the generated pack files', () => {
    const pack = buildDocumentationPack(data, {
      workspaceId: 'ws-acme',
      packType: 'full-workspace',
    })

    const zip = unzipSync(buildDocumentationPackZip(pack))
    const workspaceOverview = `${pack.folderName}/01_workspace_overview.md`
    const jsonExport = `${pack.folderName}/data_export.json`

    expect(Object.keys(zip)).toContain(workspaceOverview)
    expect(strFromU8(zip[workspaceOverview])).toContain('Workspace: ACME Logistics')
    expect(JSON.parse(strFromU8(zip[jsonExport])).meta.scope).toBe('workspace')
  })

  it('adds attachment metadata and stored files to documentation packs', () => {
    const pack = buildDocumentationPack(createSeedData({
      attachments: [
        {
          id: 'att-acme-photo',
          workspaceId: 'ws-acme',
          linkedObjectType: 'asset',
          linkedObjectId: 'ast-acme-lpmag02',
          fileName: 'lp-mag-02-photo.txt',
          fileType: 'text/plain',
          fileSize: 4,
          description: 'Photo placeholder for label printer position.',
          category: 'asset_photo',
          storageRef: 'attachment:att-acme-photo',
          blobDataUrl: 'data:text/plain;base64,ZmFrZQ==',
          createdAt: '2026-06-26T10:00:00.000Z',
          updatedAt: '2026-06-26T10:00:00.000Z',
        },
      ],
    }), {
      workspaceId: 'ws-acme',
      packType: 'full-workspace',
    })

    const attachments = pack.files.find((file) => file.name === '10_attachments.md')?.content ?? ''
    expect(attachments).toContain('lp-mag-02-photo.txt')
    expect(attachments).toContain('asset photo')

    const zip = unzipSync(buildDocumentationPackZip(pack))
    expect(Object.keys(zip).some((fileName) => fileName.endsWith('/attachments/att-acme-photo_lp-mag-02-photo.txt'))).toBe(true)
  })

  it('includes review metadata in generated Markdown files', () => {
    const pack = buildDocumentationPack({
      ...data,
      assets: data.assets.map((asset) => asset.id === 'ast-acme-lpmag02'
        ? { ...asset, reviewStatus: 'stale', lastReviewedAt: '', nextReviewAt: '2026-06-01T00:00:00.000Z' }
        : asset),
    }, {
      workspaceId: 'ws-acme',
      packType: 'full-workspace',
    }, '2026-06-25T12:00:00.000Z')

    const assets = pack.files.find((file) => file.name === '04_assets.md')?.content ?? ''
    expect(assets).toContain('Review status: stale')
    expect(assets).toContain('Review note: documentation is stale or overdue')
  })

  it('adds vendor, license, contract and renewal markdown to full workspace packs', () => {
    const pack = buildDocumentationPack(data, {
      workspaceId: 'ws-acme',
      packType: 'full-workspace',
    })

    expect(pack.files.find((file) => file.name === '11_vendors.md')?.content).toContain('Zebra Technologies')
    expect(pack.files.find((file) => file.name === '12_licenses.md')?.content).toContain('Microsoft 365 Business Premium')
    expect(pack.files.find((file) => file.name === '13_contracts.md')?.content).toContain('Zebra warehouse support')
    expect(pack.files.find((file) => file.name === '14_renewals.md')?.content).toContain('Renewal status')
    expect(pack.files.find((file) => file.name === '14_renewals.md')?.content).toContain('Days until')
    expect(pack.files.find((file) => file.name === '12_licenses.md')?.content).toContain('Cost estimate: EUR 924')
    expect(pack.files.find((file) => file.name === '13_contracts.md')?.content).toContain('Budget owner: Warehouse Manager')
    expect(pack.files.find((file) => file.name === '11_vendors.md')?.content).toContain('Support contact: Zebra Priority Desk')
    expect(pack.files.find((file) => file.name === '13_contracts.md')?.content).toContain('Escalation contact: Warehouse contract desk')
    expect(pack.files.find((file) => file.name === '13_contracts.md')?.content).toContain('Document status: Missing document for renewal window')
    expect(pack.files.find((file) => file.name === '14_renewals.md')?.content).toContain('Attachment status')
  })

  it('adds network markdown files to full workspace packs', () => {
    const pack = buildDocumentationPack(createSeedData({
      ipAddressRecords: [{
        id: 'ip-acme-printer',
        workspaceId: 'ws-acme',
        ipAddress: '192.168.40.88',
        status: 'reserved',
        linkedAssetId: 'ast-acme-lpmag02',
        linkedServiceIds: ['srv-acme-print'],
        notes: 'Reserved for replacement printer.',
        createdAt: '2026-06-27T10:00:00.000Z',
        updatedAt: '2026-06-27T10:00:00.000Z',
      }],
    }), {
      workspaceId: 'ws-acme',
      packType: 'full-workspace',
    })

    expect(pack.files.find((file) => file.name === '15_network_overview.md')?.content).toContain('Network Overview')
    expect(pack.files.find((file) => file.name === '16_vlans_subnets.md')?.content).toContain('Warehouse Operations VLAN')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('SW-MAG-01 port 24')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('Switch Port Matrix')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('| SW-MAG-01 | 24 |')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('Patch Panel Mapping')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('PP-WH-01')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('| Warehouse Patch Panel PP-WH-01 | PP-24 | SW-MAG-01 | 24 |')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('Rack Layout')
    expect(pack.files.find((file) => file.name === '17_switches_ports.md')?.content).toContain('| Rack WH-01 | U24 | SW-MAG-01 |')
    expect(pack.files.find((file) => file.name === '18_wifi_access_points.md')?.content).toContain('ACME-Scanner')
    expect(pack.files.find((file) => file.name === '19_firewalls_internet.md')?.content).toContain('FW-ACME-01 edge firewall')
    expect(pack.files.find((file) => file.name === '20_ip_registry.md')?.content).toContain('192.168.40.88')
    expect(pack.files.find((file) => file.name === '21_subnet_vlan_usage.md')?.content).toContain('Warehouse Operations Subnet')
    expect(pack.files.find((file) => file.name === '21_subnet_vlan_usage.md')?.content).toContain('Capacity')
  })

  it('generates a workspace-scoped static documentation site export', () => {
    const site = buildStaticDocumentationSite(data, 'ws-acme', '2026-06-27T12:00:00.000Z')
    const names = site.files.map((file) => file.name)
    const index = site.files.find((file) => file.name === 'index.html')?.content ?? ''
    const searchIndex = JSON.parse(site.files.find((file) => file.name === 'search-index.json')?.content ?? '[]') as Array<{ title: string }>

    expect(names).toEqual([
      'index.html',
      'assets.html',
      'services.html',
      'network.html',
      'procedures.html',
      'known-issues.html',
      'vendors.html',
      'renewals.html',
      'documents.html',
      'attachments.html',
      'search-index.json',
    ])
    expect(index).toContain('ACME Logistics')
    expect(index).toContain('Generated static documentation snapshot')
    expect(site.files.every((file) => !file.content.includes('Nova Accountancy'))).toBe(true)
    expect(searchIndex.some((item) => item.title === 'LP-MAG-02')).toBe(true)
    expect(searchIndex.some((item) => item.title.includes('Nova'))).toBe(false)
  })

  it.each([0, 1, 2, 3])('honors full workspace include-setting combination batch %i without leaking workspace data', (batch) => {
    const keys: Array<keyof DocumentationPackIncludeSettings> = [
      'includeAssets',
      'includeServices',
      'includeKnownIssues',
      'includeAttachmentsMetadata',
      'includeNetwork',
      'includeVendorsLicensesContracts',
      'includeMissingInfo',
      'includeReviewLifecycle',
    ]

    const optionalFiles: Record<keyof DocumentationPackIncludeSettings, string[]> = {
      includeAssets: ['04_assets.md'],
      includeServices: ['05_services.md'],
      includeKnownIssues: ['07_known_issues.md'],
      includeAttachmentsMetadata: ['10_attachments.md'],
      includeNetwork: [
        '15_network_overview.md',
        '16_vlans_subnets.md',
        '17_switches_ports.md',
        '18_wifi_access_points.md',
        '19_firewalls_internet.md',
        '20_ip_registry.md',
        '21_subnet_vlan_usage.md',
      ],
      includeVendorsLicensesContracts: ['11_vendors.md', '12_licenses.md', '13_contracts.md', '14_renewals.md'],
      includeMissingInfo: ['08_missing_information.md'],
      includeReviewLifecycle: [],
    }
    const alwaysIncluded = [
      '01_workspace_overview.md',
      '02_sites.md',
      '03_users.md',
      '06_procedures.md',
      '09_handover.md',
      '22_saved_documents.md',
      '23_pack_history.md',
      '24_tags.md',
      '25_saved_views.md',
      '26_procedure_runs.md',
      '27_command_library.md',
      '28_procedure_review_policies.md',
      'data_export.json',
    ]

    const masksPerBatch = 2 ** keys.length / 4
    const firstMask = batch * masksPerBatch
    for (let mask = firstMask; mask < firstMask + masksPerBatch; mask += 1) {
      const settings = includeSettingsFromMask(mask)
      const pack = buildDocumentationPack(data, {
        workspaceId: 'ws-acme',
        packType: 'full-workspace',
        includeSettings: settings,
      })
      const names = getPackFileNames(pack)

      alwaysIncluded.forEach((fileName) => expect(names, `mask ${mask} should include ${fileName}`).toContain(fileName))
      keys.forEach((key) => {
        optionalFiles[key].forEach((fileName) => {
          if (settings[key]) expect(names, `mask ${mask} should include ${fileName}`).toContain(fileName)
          else expect(names, `mask ${mask} should exclude ${fileName}`).not.toContain(fileName)
        })
      })

      const zip = unzipSync(buildDocumentationPackZip(pack))
      expect(Object.keys(zip).some((fileName) => fileName.endsWith('/data_export.json'))).toBe(true)
      expect(pack.files.every((file) => !file.content.includes('Nova Accountancy'))).toBe(true)
      expect(JSON.stringify(parsePackJsonFile(pack, 'data_export.json'))).not.toContain('blobDataUrl')
    }
  }, 15_000)

  it('keeps scoped pack manifests stable for every include-setting combination', () => {
    const keys: Array<keyof DocumentationPackIncludeSettings> = [
      'includeAssets',
      'includeServices',
      'includeKnownIssues',
      'includeAttachmentsMetadata',
      'includeNetwork',
      'includeVendorsLicensesContracts',
      'includeMissingInfo',
      'includeReviewLifecycle',
    ]
    const scopedPacks: Array<{ options: DocumentationPackOptions; files: string[]; forbidden: string }> = [
      {
        options: { workspaceId: 'ws-acme', packType: 'site-handover', siteId: 'site-acme-wh' },
        files: [
          '01_site_overview.md',
          '02_site_assets.md',
          '03_site_services.md',
          '04_site_known_issues.md',
          '05_site_procedures.md',
          '06_site_missing_information.md',
          '07_site_handover.md',
        ],
        forbidden: 'Nova Accountancy',
      },
      {
        options: { workspaceId: 'ws-acme', packType: 'service-runbook', serviceId: 'srv-acme-print' },
        files: [
          '01_service_description.md',
          '02_related_assets.md',
          '03_procedures.md',
          '04_known_issues.md',
          '05_escalation.md',
          '06_missing_information.md',
        ],
        forbidden: 'Nova Accountancy',
      },
      {
        options: { workspaceId: 'ws-nova', packType: 'missing-information' },
        files: [
          '01_missing_information_summary.md',
          '02_assets_missing_info.md',
          '03_services_missing_info.md',
          '04_procedures_missing_info.md',
          '05_recommended_next_actions.md',
        ],
        forbidden: 'ACME Logistics',
      },
    ]

    for (let mask = 0; mask < 2 ** keys.length; mask += 1) {
      const includeSettings = includeSettingsFromMask(mask)
      scopedPacks.forEach(({ options, files, forbidden }) => {
        const pack = buildDocumentationPack(data, { ...options, includeSettings })
        expect(getPackFileNames(pack), `${options.packType} mask ${mask}`).toEqual(files)
        expect(pack.files.every((file) => !file.content.includes(forbidden)), `${options.packType} mask ${mask} leaked ${forbidden}`).toBe(true)
      })
    }
  })
})

function includeSettingsFromMask(mask: number): DocumentationPackIncludeSettings {
  return {
    includeAssets: Boolean(mask & (1 << 0)),
    includeServices: Boolean(mask & (1 << 1)),
    includeKnownIssues: Boolean(mask & (1 << 2)),
    includeAttachmentsMetadata: Boolean(mask & (1 << 3)),
    includeNetwork: Boolean(mask & (1 << 4)),
    includeVendorsLicensesContracts: Boolean(mask & (1 << 5)),
    includeMissingInfo: Boolean(mask & (1 << 6)),
    includeReviewLifecycle: Boolean(mask & (1 << 7)),
  }
}
