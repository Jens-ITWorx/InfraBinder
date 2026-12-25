import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { buildFieldModeDocumentOptions, buildFieldModeSummary } from './fieldMode'

describe('field mode helpers', () => {
  it('summarizes mobile field lookup results inside one workspace', () => {
    const data = createSeedData()
    const acme = buildFieldModeSummary(data, 'ws-acme', 'LP-MAG-02')
    const nova = buildFieldModeSummary(data, 'ws-nova', 'LP-MAG-02')

    expect(acme.assets.map((asset) => asset.name)).toContain('LP-MAG-02')
    expect(acme.procedures.every((procedure) => procedure.workspaceId === 'ws-acme')).toBe(true)
    expect(nova.assets.map((asset) => asset.name)).not.toContain('LP-MAG-02')
  })

  it('finds locations, and procedures by the text of a step', () => {
    const data = createSeedData()
    const location = data.locations.find((item) => item.workspaceId === 'ws-acme')!
    const procedure = data.procedures.find((item) => item.workspaceId === 'ws-acme' && item.steps.length)!

    expect(buildFieldModeSummary(data, 'ws-acme', location.name).locations.map((item) => item.id)).toContain(location.id)
    expect(buildFieldModeSummary(data, 'ws-nova', location.name).locations.map((item) => item.id)).not.toContain(location.id)
    expect(buildFieldModeSummary(data, 'ws-acme', procedure.steps[0]).procedures.map((item) => item.id)).toContain(procedure.id)
  })

  it('says how many records match when the list is cut short', () => {
    const seed = createSeedData()
    const asset = seed.assets.find((item) => item.workspaceId === 'ws-acme')!
    const data = { ...seed, assets: Array.from({ length: 20 }, (_, index) => ({ ...asset, id: `ast-${index}`, name: `Scanner ${index}` })) }

    expect(buildFieldModeSummary(data, 'ws-acme', 'scanner')).toMatchObject({ assets: { length: 8 }, totals: { assets: 20 } })
    expect(buildFieldModeSummary(data, 'ws-acme', 'scanner', Infinity).assets).toHaveLength(20)
  })

  it('counts open capture notes but excludes processed and dismissed notes', () => {
    const data = createSeedData({
      captureNotes: [
        { id: 'cap-field-inbox', workspaceId: 'ws-acme', rawText: 'Field note', captureType: 'raw_note', status: 'inbox', linkedObjectIds: [], createdAt: '2026-06-27T10:00:00.000Z', updatedAt: '2026-06-27T10:00:00.000Z' },
        { id: 'cap-field-processed', workspaceId: 'ws-acme', rawText: 'Done note', captureType: 'raw_note', status: 'processed', linkedObjectIds: [], createdAt: '2026-06-27T10:00:00.000Z', updatedAt: '2026-06-27T10:00:00.000Z' },
        { id: 'cap-field-nova', workspaceId: 'ws-nova', rawText: 'Nova note', captureType: 'raw_note', status: 'inbox', linkedObjectIds: [], createdAt: '2026-06-27T10:00:00.000Z', updatedAt: '2026-06-27T10:00:00.000Z' },
      ],
    })

    expect(buildFieldModeSummary(data, 'ws-acme').openCaptures).toBe(1)
  })

  it('builds compact document copy options for field assets and procedures', () => {
    expect(buildFieldModeDocumentOptions('ws-acme', 'asset', 'ast-acme-lpmag02')).toMatchObject({
      workspaceId: 'ws-acme',
      scope: 'asset',
      scopeId: 'ast-acme-lpmag02',
      documentType: 'asset fiche',
      detailLevel: 'compact',
      includeNetworkSummary: true,
    })
    expect(buildFieldModeDocumentOptions('ws-acme', 'procedure', 'proc-acme-printer-reset')).toMatchObject({
      workspaceId: 'ws-acme',
      scope: 'procedure',
      scopeId: 'proc-acme-printer-reset',
      documentType: 'procedure document',
      detailLevel: 'compact',
      includeProcedures: false,
    })
  })
})
