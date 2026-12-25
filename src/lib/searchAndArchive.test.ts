import { describe, expect, it } from 'vitest'
import type { Attachment } from '../types'
import type { EntityCollection } from '../types/dataContracts'
import { buildCommandPaletteItems, buildRecentCommandItems, openResultTarget, openTarget, recentsForWorkspace } from './commandPalette'
import { advancedSearchWorkspace, archivedItemTypes, listArchivedItems, restoreArchivedItem } from './product'
import { createSeedData } from './repositorySeed'
import { createSavedView } from './tags'

const seed = createSeedData()
const ids = (results: { id: string }[]) => results.map((result) => result.id)
const search = (query: string, filters: Parameters<typeof advancedSearchWorkspace>[3] = {}, data = seed) => advancedSearchWorkspace(data, 'ws-acme', query, filters)

describe('workspace search', () => {
  it('needs a term or a filter, and a filter alone is enough', () => {
    expect(search('')).toEqual([])
    expect(search('', { archived: 'active', needsReviewOnly: false, tagIds: [] })).toEqual([])
    expect(ids(search('', { objectTypes: ['Rack'] }))).toEqual(ids(seed.racks.filter((rack) => rack.workspaceId === 'ws-acme')))
  })

  it('returns the tagged records with gaps for the critical documentation gaps view', () => {
    const view = seed.savedViews.find((item) => item.id === 'view-acme-critical-gaps')!
    const data = {
      ...seed,
      assets: seed.assets.map((asset) => ['ast-acme-lpmag02', 'ast-nova-lap204'].includes(asset.id) ? { ...asset, tagIds: ['tag-acme-critical'], missingFields: ['Serial number'] } : { ...asset, tagIds: [] }),
      services: seed.services.map((service) => ({ ...service, tagIds: [] })),
    }

    expect(ids(search(view.filters.query ?? '', { tagIds: view.filters.tagIds, missingInfoOnly: view.filters.missingInfoOnly }, data))).toEqual(['ast-acme-lpmag02'])
  })

  it('has example records behind every saved view of the sample data', () => {
    for (const view of seed.savedViews) {
      expect(advancedSearchWorkspace(seed, view.workspaceId, view.filters.query ?? '', { tagIds: view.filters.tagIds, missingInfoOnly: view.filters.missingInfoOnly }), view.name).not.toEqual([])
    }
  })

  it('finds serial numbers, MAC addresses in any notation and mail addresses', () => {
    const data = {
      ...seed,
      assets: seed.assets.map((asset) => asset.id === 'ast-acme-lpmag02' ? { ...asset, serialNumber: 'XZB-99120', macAddress: '00:1B:44:11:3A:B7' } : asset),
    }
    const user = seed.users.find((item) => item.workspaceId === 'ws-acme' && item.email)!

    expect(ids(search('xzb-99120', {}, data))).toEqual(['ast-acme-lpmag02'])
    expect(ids(search('001b.4411.3ab7', {}, data))).toEqual(['ast-acme-lpmag02'])
    expect(ids(search(user.email))).toContain(user.id)
  })

  it('leaves processed captures out of open captures', () => {
    const [note] = seed.captureNotes.filter((item) => item.workspaceId === 'ws-acme')
    const data = { ...seed, captureNotes: [{ ...note, id: 'cap-open', status: 'inbox' as const }, { ...note, id: 'cap-done', status: 'processed' as const }, { ...note, id: 'cap-gone', status: 'dismissed' as const }] }

    expect(ids(search('', { openCapturesOnly: true }, data))).toEqual(['cap-open'])
  })

  it('filters on renewals, also by the words saved views use', () => {
    const license = { ...seed.licenses.find((item) => item.workspaceId === 'ws-acme')!, renewalDate: '2020-01-01' }
    const data = { ...seed, licenses: [license, { ...license, id: 'license-later', renewalDate: '2090-01-01', expiryDate: '2090-01-01' }] }

    expect(ids(search('', { objectTypes: ['License'], renewalStates: ['overdue'] }, data))).toEqual([license.id])
    expect(ids(search('', { objectTypes: ['License'], renewalStates: ['current'] }, data))).toEqual(['license-later'])
  })

  it('names linked services and survives an unknown observation date', () => {
    const issue = { ...seed.knownIssues.find((item) => item.workspaceId === 'ws-acme')!, title: 'Odd one', linkedObjectIds: ['srv-acme-print'], lastObserved: '' }
    const [result] = search('Odd one', {}, { ...seed, knownIssues: [issue] })

    expect(result.relations).toEqual([seed.services.find((item) => item.id === 'srv-acme-print')!.name])
    expect(result.context).toContain('unknown')
  })

  it('gives saved views made in the same second their own id', () => {
    const view = { workspaceId: 'ws-acme', name: 'Racks', description: '', filters: {} }

    expect(createSavedView(seed, view, '2026-01-01T00:00:00Z').savedView.id).not.toBe(createSavedView(seed, view, '2026-01-01T00:00:00Z').savedView.id)
  })
})

describe('archive center', () => {
  const archivedAt = '2026-06-26T09:00:00.000Z'
  const archivable = (Object.keys(seed) as EntityCollection[]).filter((collection) => !['auditEvents', 'documentVersions'].includes(collection))

  it.each(archivable)('lists and restores archived %s', (collection) => {
    const record = { ...seed[collection][0], id: 'archived-record', ...(collection === 'workspaces' || collection === 'templates' ? {} : { workspaceId: 'ws-acme' }), archivedAt }
    const data = { ...seed, [collection]: [...seed[collection], record] }
    const item = listArchivedItems(data, 'ws-acme').find((candidate) => candidate.id === 'archived-record')!

    expect(item.collection).toBe(collection)
    expect(archivedItemTypes).toContain(item.type)
    expect(listArchivedItems(restoreArchivedItem(data, item.collection, item.id), 'ws-acme').map((candidate) => candidate.id)).not.toContain('archived-record')
  })

  it('titles records that have no name', () => {
    const data = {
      ...seed,
      ipAddressRecords: [{ ...seed.ipAddressRecords[0], workspaceId: 'ws-acme', ipAddress: '10.9.8.7', archivedAt }],
      rackUnits: [{ ...seed.rackUnits[0], workspaceId: 'ws-acme', label: '', unit: 12, archivedAt }],
    }

    expect(listArchivedItems(data, 'ws-acme').map((item) => item.title)).toEqual(expect.arrayContaining(['10.9.8.7', 'U12']))
  })

  it('keeps other workspaces out of search', () => {
    const data = { ...seed, workspaces: seed.workspaces.map((item) => item.id === 'ws-nova' ? { ...item, archivedAt } : item) }

    expect(search('Nova', { archived: 'only' }, data)).toEqual([])
    expect(listArchivedItems(data, 'ws-acme').find((item) => item.type === 'Workspace')?.workspaceId).toBe('ws-nova')
  })
})

describe('command palette', () => {
  it('keeps hits on fields it does not show', () => {
    const data = { ...seed, assets: seed.assets.map((asset) => asset.id === 'ast-acme-lpmag02' ? { ...asset, serialNumber: 'XZB-99120' } : asset) }

    expect(buildCommandPaletteItems(data, 'ws-acme', 'XZB-99120').map((item) => item.title)).toContain('LP-MAG-02')
  })

  it('offers Field Mode and every saved view', () => {
    const items = buildCommandPaletteItems(seed, 'ws-acme', '')

    expect(items.map((item) => item.id)).toContain('view-field-mode')
    expect(items.map((item) => item.id)).toContain('saved-view-view-acme-critical-gaps')
    expect(items.map((item) => item.id)).toContain('workspace-ws-nova')
  })

  it('hides recents of another workspace', () => {
    const recent = buildCommandPaletteItems(seed, 'ws-acme', 'LP-MAG-02').filter((item) => item.action.type === 'open_object')
    const show = (workspaceId: string) => buildRecentCommandItems([], recent.map((item) => item.id), recentsForWorkspace(recent, seed, workspaceId))

    expect(show('ws-acme').length).toBeGreaterThan(0)
    expect(show('ws-nova')).toEqual([])
  })

  it('opens an attachment on the record that carries it', () => {
    const attachment = { id: 'att-1', workspaceId: 'ws-acme', linkedObjectType: 'knownIssue', linkedObjectId: 'ki-1' } as Attachment

    expect(openTarget({ ...seed, attachments: [attachment] }, { objectType: 'Attachment', objectId: 'att-1' })).toEqual({ objectType: 'Known Issue', objectId: 'ki-1', view: 'known-issues' })
  })

  it('opens an archived result in the archive', () => {
    expect(openResultTarget(seed, { type: 'Asset', id: 'ast-1', archived: true }).view).toBe('archive-center')
    expect(openResultTarget(seed, { type: 'Asset', id: 'ast-1', archived: false }).view).toBe('assets')
  })
})
