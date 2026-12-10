import { describe, expect, it } from 'vitest'
import {
  buildWorkspaceSearchHint,
  buildDocumentMarkdown,
  buildMissingInformation,
  searchWorkspace,
} from './workspace'
import {
  initialAssets,
  initialContracts,
  initialKnownIssues,
  initialLicenses,
  initialLocations,
  initialNetworkObjects,
  initialProcedures,
  initialServices,
  initialSites,
  initialUsers,
  initialVendors,
  initialWorkspaces,
} from '../data/mockData'
import { createSeedData } from './repositorySeed'

const data = {
  workspaces: initialWorkspaces,
  sites: initialSites,
  locations: initialLocations,
  users: initialUsers,
  assets: initialAssets,
  services: initialServices,
  procedures: initialProcedures,
  knownIssues: initialKnownIssues,
  vendors: initialVendors,
  licenses: initialLicenses,
  contracts: initialContracts,
  networkObjects: initialNetworkObjects,
}

describe('workspace product rules', () => {
  it('searches only inside the active workspace', () => {
    const acmeResults = searchWorkspace(data, 'ws-acme', 'LP-MAG-02')
    const novaResults = searchWorkspace(data, 'ws-nova', 'LP-MAG-02')

    expect(acmeResults.some((result) => result.title === 'LP-MAG-02')).toBe(true)
    expect(novaResults).toHaveLength(0)
  })

  it('derives missing information from scoped workspace objects', () => {
    const missing = buildMissingInformation(data, 'ws-acme')

    expect(missing.some((item) => item.objectName === 'LP-MAG-02' && item.field === 'Serial number')).toBe(true)
    expect(missing.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
  })

  it('includes site and location documentation gaps in missing information', () => {
    const missing = buildMissingInformation({
      ...data,
      sites: [
        ...data.sites,
        {
          id: 'site-acme-new',
          workspaceId: 'ws-acme',
          name: 'New Depot',
          type: 'Depot',
          address: '',
          primaryContact: '',
          notes: '',
          assetIds: [],
          serviceIds: [],
        },
      ],
      locations: [
        ...data.locations,
        {
          id: 'loc-acme-new',
          workspaceId: 'ws-acme',
          siteId: 'site-acme-new',
          name: 'Spare Room',
          type: '',
          floor: '',
          room: '',
          notes: '',
          assetIds: [],
          serviceIds: [],
          knownIssueIds: [],
          procedureIds: [],
        },
      ],
    }, 'ws-acme')

    expect(missing.some((item) => item.objectType === 'Site' && item.objectName === 'New Depot' && item.field === 'Address')).toBe(true)
    expect(missing.some((item) => item.objectType === 'Location' && item.objectName === 'Spare Room' && item.field === 'Linked assets or services')).toBe(true)
  })

  it('generates document markdown with workspace and scope context', () => {
    const markdown = buildDocumentMarkdown(data, {
      workspaceId: 'ws-acme',
      scope: 'asset',
      scopeId: 'ast-acme-lpmag02',
      documentType: 'asset fiche',
      detailLevel: 'standard',
      includeRelations: true,
      includeKnownIssues: true,
      includeProcedures: true,
      includeMissingInfo: true,
      includeSupportNotes: true,
      includeNetworkSummary: true,
    })

    expect(markdown).toContain('ACME Logistics')
    expect(markdown).toContain('Scope: asset')
    expect(markdown).toContain('LP-MAG-02')
    expect(markdown).toContain('Queue hangs after power loss')
  })

  it('finds capture notes only inside the active workspace', () => {
    const localData = createSeedData()
    const acmeResults = searchWorkspace(localData, 'ws-acme', 'restore test')
    const novaResults = searchWorkspace(localData, 'ws-nova', 'restore test')

    expect(acmeResults.some((result) => result.type === 'Capture Note' && result.title.includes('NAS-ACME-01'))).toBe(true)
    expect(novaResults.some((result) => result.type === 'Capture Note')).toBe(false)
  })

  it('finds attachment metadata only inside the active workspace', () => {
    const localData = createSeedData({
      attachments: [
        {
          id: 'att-acme-manual',
          workspaceId: 'ws-acme',
          linkedObjectType: 'asset',
          linkedObjectId: 'ast-acme-lpmag02',
          fileName: 'lp-mag-02-service-manual.pdf',
          fileType: 'application/pdf',
          fileSize: 420_000,
          description: 'Service manual for warehouse label printer.',
          category: 'manual',
          storageRef: 'attachment:att-acme-manual',
          createdAt: '2026-06-26T10:00:00.000Z',
          updatedAt: '2026-06-26T10:00:00.000Z',
        },
      ],
    })
    const acmeResults = searchWorkspace(localData, 'ws-acme', 'service manual')
    const novaResults = searchWorkspace(localData, 'ws-nova', 'service manual')

    expect(acmeResults.some((result) => result.type === 'Attachment' && result.title === 'lp-mag-02-service-manual.pdf')).toBe(true)
    expect(novaResults.some((result) => result.type === 'Attachment')).toBe(false)
  })

  it('finds vendors, licenses and contracts only inside the active workspace', () => {
    const localData = createSeedData()
    const acmeResults = searchWorkspace(localData, 'ws-acme', 'Zebra')
    const novaResults = searchWorkspace(localData, 'ws-nova', 'Zebra')

    expect(acmeResults.some((result) => result.type === 'Vendor' && result.title === 'Zebra Technologies')).toBe(true)
    expect(acmeResults.some((result) => result.type === 'Contract' && result.title.includes('Zebra'))).toBe(true)
    expect(novaResults.some((result) => result.type === 'Vendor' || result.type === 'Contract')).toBe(false)
  })

  it('adds vendor, license and contract documentation gaps to missing information', () => {
    const missing = buildMissingInformation(createSeedData({
      vendors: [
        {
          id: 'vendor-acme-empty',
          workspaceId: 'ws-acme',
          name: 'No Contact Vendor',
          vendorType: 'service_provider',
          website: '',
          supportUrl: '',
          supportEmail: '',
          supportPhone: '',
          accountReference: '',
          credentialLocation: '',
          notes: '',
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedContractIds: [],
          createdAt: '2026-06-25T00:00:00.000Z',
          updatedAt: '2026-06-25T00:00:00.000Z',
        },
      ],
      licenses: [
        {
          id: 'license-acme-empty',
          workspaceId: 'ws-acme',
          name: 'Unscoped subscription',
          licenseType: 'subscription',
          productName: 'Unscoped subscription',
          seatCount: 0,
          assignedUserIds: [],
          linkedAssetIds: [],
          linkedServiceIds: [],
          renewalDate: '',
          expiryDate: '',
          costNotes: '',
          portalUrl: '',
          licenseLocation: '',
          notes: '',
          createdAt: '2026-06-25T00:00:00.000Z',
          updatedAt: '2026-06-25T00:00:00.000Z',
        },
      ],
      contracts: [
        {
          id: 'contract-acme-empty',
          workspaceId: 'ws-acme',
          name: 'Undated support agreement',
          contractType: 'support',
          startDate: '',
          endDate: '',
          renewalDate: '',
          supportLevel: '',
          slaNotes: '',
          contactNotes: '',
          documentAttachmentIds: [],
          linkedAssetIds: [],
          linkedServiceIds: [],
          notes: '',
          createdAt: '2026-06-25T00:00:00.000Z',
          updatedAt: '2026-06-25T00:00:00.000Z',
        },
      ],
    }), 'ws-acme')

    expect(missing.some((item) => item.objectType === 'Vendor' && item.field === 'Support contact')).toBe(true)
    expect(missing.some((item) => item.objectType === 'License' && item.field === 'License scope')).toBe(true)
    expect(missing.some((item) => item.objectType === 'Contract' && item.field === 'Contract dates')).toBe(true)
    expect(missing.some((item) => item.objectType === 'Contract' && item.field === 'Contract document')).toBe(true)
  })

  it('generates renewal report markdown with vendor, license and contract context', () => {
    const markdown = buildDocumentMarkdown(createSeedData(), {
      workspaceId: 'ws-acme',
      scope: 'full workspace',
      documentType: 'renewal report',
      detailLevel: 'standard',
      includeRelations: true,
      includeKnownIssues: true,
      includeProcedures: true,
      includeMissingInfo: true,
      includeSupportNotes: true,
      includeNetworkSummary: false,
    })

    expect(markdown).toContain('Renewal Report')
    expect(markdown).toContain('Microsoft 365 Business Premium')
    expect(markdown).toContain('Zebra warehouse support')
    expect(markdown).toContain('Attachment status')
    expect(markdown).toContain('Missing document for renewal window')
  })

  it('generates support contact report markdown from active workspace contacts', () => {
    const markdown = buildDocumentMarkdown(createSeedData(), {
      workspaceId: 'ws-acme',
      scope: 'full workspace',
      documentType: 'support contact report',
      detailLevel: 'standard',
      includeRelations: true,
      includeKnownIssues: true,
      includeProcedures: true,
      includeMissingInfo: true,
      includeSupportNotes: true,
      includeNetworkSummary: false,
    })

    expect(markdown).toContain('Support Contact Report')
    expect(markdown).toContain('Zebra Priority Desk')
    expect(markdown).toContain('Warehouse contract desk')
    expect(markdown).toContain('Printing service owner')
    expect(markdown).not.toContain('Nova CSP support')
  })

  it('includes attachment references in generated Markdown', () => {
    const localData = createSeedData({
      attachments: [
        {
          id: 'att-acme-photo',
          workspaceId: 'ws-acme',
          linkedObjectType: 'asset',
          linkedObjectId: 'ast-acme-lpmag02',
          fileName: 'lp-mag-02-shelf.jpg',
          fileType: 'image/jpeg',
          fileSize: 210_000,
          description: 'Photo showing shelf position and label roll path.',
          category: 'asset_photo',
          storageRef: 'attachment:att-acme-photo',
          createdAt: '2026-06-26T10:00:00.000Z',
          updatedAt: '2026-06-26T10:00:00.000Z',
        },
      ],
    })

    const markdown = buildDocumentMarkdown(localData, {
      workspaceId: 'ws-acme',
      scope: 'asset',
      scopeId: 'ast-acme-lpmag02',
      documentType: 'asset fiche',
      detailLevel: 'standard',
      includeRelations: true,
      includeKnownIssues: true,
      includeProcedures: true,
      includeMissingInfo: true,
      includeSupportNotes: true,
      includeNetworkSummary: false,
    })

    expect(markdown).toContain('## Attachments / Evidence')
    expect(markdown).toContain('lp-mag-02-shelf.jpg')
    expect(markdown).toContain('asset photo')
  })

  it('builds search hints from the active workspace only', () => {
    const localData = createSeedData()

    expect(buildWorkspaceSearchHint(localData, 'ws-acme')).toContain('LP-MAG-02')
    expect(buildWorkspaceSearchHint(localData, 'ws-nova')).not.toContain('LP-MAG-02')
    expect(buildWorkspaceSearchHint(localData, 'ws-nova')).toContain('Sarah')
  })

  it('finds network objects by VLAN, subnet, IP, port and SSID inside the active workspace', () => {
    const localData = createSeedData()
    const vlanResults = searchWorkspace(localData, 'ws-acme', '40')
    const subnetResults = searchWorkspace(localData, 'ws-acme', '192.168.40.0/24')
    const portResults = searchWorkspace(localData, 'ws-acme', 'port 24')
    const ssidResults = searchWorkspace(localData, 'ws-acme', 'ACME-Scanner')
    const novaResults = searchWorkspace(localData, 'ws-nova', 'ACME-Scanner')

    expect(vlanResults.some((result) => result.type === 'Network' && result.title === 'Warehouse Operations VLAN')).toBe(true)
    expect(subnetResults.some((result) => result.type === 'Network' && result.title === 'Warehouse Operations Subnet')).toBe(true)
    expect(portResults.some((result) => result.type === 'Network' && result.title === 'SW-MAG-01 port 24')).toBe(true)
    expect(ssidResults.some((result) => result.type === 'Network' && result.title === 'ACME-Scanner')).toBe(true)
    expect(novaResults.some((result) => result.type === 'Network')).toBe(false)
  })

  it('finds racks only inside the active workspace', () => {
    const localData = createSeedData()
    const acmeResults = searchWorkspace(localData, 'ws-acme', 'Rack WH-01')
    const novaResults = searchWorkspace(localData, 'ws-nova', 'Rack WH-01')

    expect(acmeResults.some((result) => result.type === 'Rack' && result.title === 'Rack WH-01')).toBe(true)
    expect(novaResults.some((result) => result.type === 'Rack')).toBe(false)
  })

  it('finds IP registry records inside the active workspace only', () => {
    const localData = createSeedData({
      ipAddressRecords: [{
        id: 'ip-acme-printer',
        workspaceId: 'ws-acme',
        ipAddress: '192.168.40.88',
        status: 'reserved',
        linkedAssetId: 'ast-acme-lpmag02',
        linkedServiceIds: ['srv-acme-print'],
        notes: 'Reserved for label printer replacement.',
        createdAt: '2026-06-27T10:00:00.000Z',
        updatedAt: '2026-06-27T10:00:00.000Z',
      }],
    })

    expect(searchWorkspace(localData, 'ws-acme', '192.168.40.88').some((result) => result.type === 'Network' && result.title === '192.168.40.88')).toBe(true)
    expect(searchWorkspace(localData, 'ws-nova', '192.168.40.88')).toHaveLength(0)
  })

  it('adds network documentation gaps to missing information', () => {
    const missing = buildMissingInformation(createSeedData(), 'ws-acme')

    expect(missing.some((item) => item.objectType === 'Network' && item.objectName === 'Warehouse Operations Subnet' && item.field === 'Gateway')).toBe(true)
  })

  it('generates network overview markdown with VLAN and subnet context', () => {
    const markdown = buildDocumentMarkdown(createSeedData({
      ipAddressRecords: [{
        id: 'ip-acme-printer-reserve',
        workspaceId: 'ws-acme',
        ipAddress: '192.168.40.88',
        status: 'reserved',
        subnetId: 'net-acme-subnet40',
        linkedAssetId: 'ast-acme-lpmag02',
        linkedNetworkObjectId: '',
        linkedServiceIds: ['srv-acme-print'],
        notes: 'Reserved for label printer replacement.',
        createdAt: '2026-06-27T10:00:00.000Z',
        updatedAt: '2026-06-27T10:00:00.000Z',
      }],
    }), {
      workspaceId: 'ws-acme',
      scope: 'full workspace',
      documentType: 'network overview',
      detailLevel: 'standard',
      includeRelations: true,
      includeKnownIssues: true,
      includeProcedures: true,
      includeMissingInfo: true,
      includeSupportNotes: true,
      includeNetworkSummary: true,
    })

    expect(markdown).toContain('Network Overview')
    expect(markdown).toContain('Warehouse Operations VLAN')
    expect(markdown).toContain('192.168.40.0/24')
    expect(markdown).toContain('IP Address Registry')
    expect(markdown).toContain('192.168.40.88')
    expect(markdown).toContain('Subnet and VLAN Usage')
    expect(markdown).toContain('Warehouse Operations Subnet')
    expect(markdown).toContain('Switch Port Matrix')
    expect(markdown).toContain('| SW-MAG-01 | 24 |')
    expect(markdown).toContain('Patch Panel Mapping')
    expect(markdown).toContain('| Warehouse Patch Panel PP-WH-01 | PP-24 | SW-MAG-01 | 24 |')
    expect(markdown).toContain('Rack Layout')
    expect(markdown).toContain('Rack WH-01')
    expect(markdown).toContain('| Rack WH-01 | U24 | SW-MAG-01 |')
    expect(markdown).toContain('Scope: full workspace')
  })
})
