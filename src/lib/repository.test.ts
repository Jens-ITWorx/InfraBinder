import { describe, expect, it } from 'vitest'
import { createRepository } from './repository'
import { createSeedData } from './repositorySeed'
import { DATA_STORAGE_KEY, createMemoryStorage } from './storage'

describe('local-first repository', () => {
  it('normalizes the legacy demo workspace name consistently', () => {
    const seed = createSeedData()
    const normalized = createSeedData({
      workspaces: seed.workspaces.map((workspace) => workspace.id === 'ws-demo'
        ? { ...workspace, name: 'Sample MSP' }
        : workspace),
    })

    expect(normalized.workspaces.find((workspace) => workspace.id === 'ws-demo')?.name).toBe('MSP Operations')
  })

  it('loads normalized seed data on first start and persists updates', async () => {
    const storage = createMemoryStorage()
    const repository = createRepository(storage)

    const firstLoad = await repository.loadAllData()
    const asset = firstLoad.assets.find((item) => item.id === 'ast-acme-lpmag02')

    expect(asset?.createdAt).toBeTruthy()
    expect(asset?.updatedAt).toBeTruthy()
    expect(asset?.missingFields).toContain('Serial number')

    await repository.saveEntity('assets', {
      ...asset!,
      serialNumber: 'ZBR-DEMO-02',
    })

    const secondLoad = await repository.loadAllData()
    const updatedAsset = secondLoad.assets.find((item) => item.id === 'ast-acme-lpmag02')

    expect(updatedAsset?.serialNumber).toBe('ZBR-DEMO-02')
    expect(updatedAsset?.missingFields).not.toContain('Serial number')
    expect(updatedAsset?.qualityScore).toBeGreaterThan(asset!.qualityScore)
  })

  it('archives entities without leaking them into active scoped data', async () => {
    const repository = createRepository(createMemoryStorage())

    await repository.loadAllData()
    await repository.archiveEntity('assets', 'ast-acme-lpmag01')
    const data = await repository.loadAllData()

    expect(data.assets.find((asset) => asset.id === 'ast-acme-lpmag01')?.archivedAt).toBeTruthy()
  })

  it('restores local data back to the stable sample seed', async () => {
    const repository = createRepository(createMemoryStorage())
    const seed = createSeedData()

    await repository.loadAllData()
    await repository.saveEntity('assets', {
      ...seed.assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
      name: 'Edited printer',
      serialNumber: 'LOCAL-EDIT',
    })

    const reset = await repository.restoreSampleData()
    const reloaded = await repository.loadAllData()
    const resetAsset = reloaded.assets.find((asset) => asset.id === 'ast-acme-lpmag02')

    expect(reset.assets.find((asset) => asset.id === 'ast-acme-lpmag02')?.name).toBe('LP-MAG-02')
    expect(resetAsset?.name).toBe('LP-MAG-02')
    expect(resetAsset?.serialNumber).toBe('')
  })

  it('removes cross-workspace relations when data is normalized', () => {
    const seed = createSeedData()
    const normalized = createSeedData({
      assets: [
        {
          ...seed.assets[0],
          serviceIds: ['srv-acme-print', 'srv-nova-vpn'],
          procedureIds: ['proc-acme-prn-reset', 'proc-nova-vpn-reset'],
          knownIssueIds: ['ki-acme-queue-hang', 'ki-nova-vpn-mfa'],
        },
      ],
    })
    const asset = normalized.assets[0]

    expect(asset.serviceIds).toEqual(['srv-acme-print'])
    expect(asset.procedureIds).toEqual(['proc-acme-prn-reset'])
    expect(asset.knownIssueIds).toEqual(['ki-acme-queue-hang'])
  })

  it('removes cross-workspace vendor, license and contract relations when data is normalized', () => {
    const seed = createSeedData()
    const normalized = createSeedData({
      vendors: [
        {
          ...seed.vendors.find((vendor) => vendor.id === 'vendor-acme-zebra')!,
          linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
          linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
          linkedContractIds: ['contract-acme-zebra-support', 'contract-nova-m365'],
        },
      ],
      licenses: [
        {
          ...seed.licenses.find((license) => license.id === 'license-acme-m365')!,
          vendorId: 'vendor-nova-microsoft',
          assignedUserIds: ['usr-acme-john', 'usr-nova-sarah'],
          linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
          linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
        },
      ],
      contracts: [
        {
          ...seed.contracts.find((contract) => contract.id === 'contract-acme-zebra-support')!,
          vendorId: 'vendor-nova-microsoft',
          linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
          linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
        },
      ],
    })

    expect(normalized.vendors[0].linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(normalized.vendors[0].linkedServiceIds).toEqual(['srv-acme-print'])
    expect(normalized.vendors[0].linkedContractIds).toEqual(['contract-acme-zebra-support'])
    expect(normalized.licenses[0].vendorId).toBe('')
    expect(normalized.licenses[0].assignedUserIds).toEqual(['usr-acme-john'])
    expect(normalized.licenses[0].linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(normalized.licenses[0].linkedServiceIds).toEqual(['srv-acme-print'])
    expect(normalized.contracts[0].vendorId).toBe('')
    expect(normalized.contracts[0].linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(normalized.contracts[0].linkedServiceIds).toEqual(['srv-acme-print'])
  })

  it('removes cross-workspace network object relations when data is normalized', () => {
    const seed = createSeedData()
    const normalized = createSeedData({
      networkObjects: [
        {
          ...seed.networkObjects.find((item) => item.id === 'net-acme-swmag01-p24')!,
          parentNetworkObjectId: 'net-nova-vlan20',
          linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
          linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
          linkedLocationIds: ['loc-acme-wh-zoneb', 'loc-nova-server'],
          linkedVendorIds: ['vendor-acme-zebra', 'vendor-nova-microsoft'],
          linkedContractIds: ['contract-acme-zebra-support', 'contract-nova-m365'],
          linkedKnownIssueIds: ['ki-acme-queue-hang', 'ki-nova-meeting-audio'],
        },
      ],
    })
    const networkObject = normalized.networkObjects[0]

    expect(networkObject.parentNetworkObjectId).toBe('')
    expect(networkObject.linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(networkObject.linkedServiceIds).toEqual(['srv-acme-print'])
    expect(networkObject.linkedLocationIds).toEqual(['loc-acme-wh-zoneb'])
    expect(networkObject.linkedVendorIds).toEqual(['vendor-acme-zebra'])
    expect(networkObject.linkedContractIds).toEqual(['contract-acme-zebra-support'])
    expect(networkObject.linkedKnownIssueIds).toEqual(['ki-acme-queue-hang'])
  })

  it('does not inject protected inventory records into the public local seed', async () => {
    const seed = createSeedData()
    const oldLocalData = createSeedData({
      services: seed.services.filter((service) => service.id !== 'private-only-service'),
      assets: seed.assets.filter((asset) => asset.id !== 'private-only-asset'),
      networkObjects: seed.networkObjects.filter((networkObject) => networkObject.id !== 'private-only-network-object'),
      ipAddressRecords: seed.ipAddressRecords.filter((record) => record.id !== 'private-only-ip-record'),
      knownIssues: seed.knownIssues.filter((issue) => issue.id !== 'private-only-issue'),
      captureNotes: seed.captureNotes.filter((note) => note.id !== 'private-only-note'),
      commandSnippets: seed.commandSnippets.filter((snippet) => snippet.id !== 'private-only-command'),
      documents: seed.documents.filter((document) => document.id !== 'private-only-document'),
      savedViews: seed.savedViews.filter((view) => view.id !== 'private-only-view'),
    })
    const repository = createRepository(createMemoryStorage({ [DATA_STORAGE_KEY]: oldLocalData }), {
      enrichmentSeedProvider: () => createSeedData(),
    })

    const enriched = await repository.loadAllData()

    expect(enriched.services.some((service) => service.id === 'private-only-service')).toBe(false)
    expect(enriched.assets.some((asset) => asset.id === 'private-only-asset')).toBe(false)
    expect(enriched.networkObjects.some((networkObject) => networkObject.id === 'private-only-network-object')).toBe(false)
    expect(enriched.ipAddressRecords.some((record) => record.id === 'private-only-ip-record')).toBe(false)
    expect(enriched.knownIssues.some((issue) => issue.id === 'private-only-issue')).toBe(false)
    expect(enriched.captureNotes.some((note) => note.id === 'private-only-note')).toBe(false)
    expect(enriched.commandSnippets.some((snippet) => snippet.id === 'private-only-command')).toBe(false)
    expect(enriched.documents.some((document) => document.id === 'private-only-document')).toBe(false)
    expect(enriched.savedViews.some((view) => view.id === 'private-only-view')).toBe(false)

    const reloaded = await repository.loadAllData()
    expect(reloaded.auditEvents.filter((event) => event.id.startsWith('private-only-audit'))).toHaveLength(0)
    expect(reloaded.assets.filter((asset) => asset.id === 'private-only-asset')).toHaveLength(0)
  })

  it('does not reintroduce protected inventory when unrelated audit history exists', async () => {
    const seed = createSeedData()
    const oldLocalData = createSeedData({
      documents: seed.documents.filter((document) => document.id !== 'private-only-document'),
      savedViews: seed.savedViews.filter((view) => view.id !== 'private-only-view'),
      services: seed.services.filter((service) => service.id !== 'private-only-service'),
      knownIssues: seed.knownIssues.filter((issue) => issue.id !== 'private-only-issue'),
      auditEvents: [
        ...seed.auditEvents,
        {
          id: 'unrelated-public-audit',
          workspaceId: 'ws-acme',
          entityType: 'Workspace',
          entityId: 'ws-acme',
          action: 'update',
          timestamp: '2026-07-13T08:00:00.000Z',
          actor: 'local user',
          summary: 'Unrelated public audit event',
        },
      ],
    })
    const repository = createRepository(createMemoryStorage({ [DATA_STORAGE_KEY]: oldLocalData }), {
      enrichmentSeedProvider: () => createSeedData(),
    })

    const enriched = await repository.loadAllData()

    expect(enriched.documents.some((document) => document.id === 'private-only-document')).toBe(false)
    expect(enriched.savedViews.some((view) => view.id === 'private-only-view')).toBe(false)
    expect(enriched.services.some((service) => service.id === 'private-only-service')).toBe(false)
    expect(enriched.knownIssues.some((issue) => issue.id === 'private-only-issue')).toBe(false)
  })
})
