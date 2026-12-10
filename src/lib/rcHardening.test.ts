import { describe, expect, it } from 'vitest'
import { exportAllData, importBackupPayload } from './importExport'
import { advancedSearchWorkspace, bulkArchiveItems, listArchivedItems, restoreArchivedItem } from './product'
import { scanForSecretLikeContent, verifyAllDataRoundtrip, verifyWorkspaceIsolation } from './rcHardening'
import { createSeedData } from './repositorySeed'

describe('local v1 rc hardening', () => {
  it('roundtrips all-data export without embedding attachment blob data', () => {
    const seed = createSeedData()
    const backup = exportAllData(seed)
    const imported = importBackupPayload(backup)
    const result = verifyAllDataRoundtrip(seed, imported)

    expect(result.ok).toBe(true)
    expect(result.counts.workspaces).toBe(seed.workspaces.length)
    expect(result.counts.assets).toBe(seed.assets.length)
    expect(result.counts.networkObjects).toBe(seed.networkObjects.length)
    expect(result.counts.vendors).toBe(seed.vendors.length)
    expect(result.counts.templates).toBe(seed.templates.length)
    expect(result.counts.documents).toBe(seed.documents.length)
    expect(result.counts.tags).toBe(seed.tags.length)
    expect(JSON.stringify(backup)).not.toContain('blobDataUrl')
  })

  it('audits workspace isolation across search, tags, vendors, network, documents, captures and templates', () => {
    const result = verifyWorkspaceIsolation(createSeedData(), 'ws-acme', 'ws-nova')

    expect(result.ok).toBe(true)
    expect(result.leaks).toEqual([])
  })

  it('detects archived items consistently in list, restore and search filters', () => {
    const archived = bulkArchiveItems(createSeedData(), 'assets', ['ast-acme-lpmag02'], '2026-06-26T12:00:00.000Z')

    expect(advancedSearchWorkspace(archived, 'ws-acme', 'LP-MAG-02').map((item) => item.id)).not.toContain('ast-acme-lpmag02')
    expect(advancedSearchWorkspace(archived, 'ws-acme', 'LP-MAG-02', { archived: 'only' }).map((item) => item.id)).toContain('ast-acme-lpmag02')
    expect(listArchivedItems(archived, 'ws-acme', 'Asset').map((item) => item.id)).toContain('ast-acme-lpmag02')

    const restored = restoreArchivedItem(archived, 'assets', 'ast-acme-lpmag02', '2026-06-26T13:00:00.000Z')

    expect(advancedSearchWorkspace(restored, 'ws-acme', 'LP-MAG-02').map((item) => item.id)).toContain('ast-acme-lpmag02')
    expect(listArchivedItems(restored, 'ws-acme', 'Asset').map((item) => item.id)).not.toContain('ast-acme-lpmag02')
  })

  it('passes a no-secrets scan for sample data and exported JSON', () => {
    const seed = createSeedData()
    const backup = exportAllData(seed)

    expect(scanForSecretLikeContent(seed).findings).toEqual([])
    expect(scanForSecretLikeContent(backup).findings).toEqual([])
  })
})
