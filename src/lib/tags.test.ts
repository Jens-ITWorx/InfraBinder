import { describe, expect, it } from 'vitest'
import { buildDocumentationPack, getPackFileNames } from './documentationPacks'
import { exportAllData, exportWorkspaceData, importBackupPayload } from './importExport'
import { advancedSearchWorkspace, bulkAddTagItems } from './product'
import { createSeedData } from './repositorySeed'
import {
  addTagToItems,
  removeTagFromItems,
  tagsForWorkspace,
  validateSavedViewDraft,
  validateTagDraft,
} from './tags'

describe('tags and saved views', () => {
  it('validates tag and saved view drafts', () => {
    expect(validateTagDraft({ name: '', workspaceId: '' }).errors).toContain('Tag name is required.')
    expect(validateTagDraft({ name: 'critical', workspaceId: 'ws-acme' }).errors).toEqual([])
    expect(validateSavedViewDraft({ name: '', workspaceId: 'ws-acme', filters: {} }).errors).toContain('Saved view name is required.')
    expect(validateSavedViewDraft({ name: 'Critical documentation gaps', workspaceId: 'ws-acme', filters: { tagIds: ['tag-critical'] } }).errors).toEqual([])
  })

  it('filters tags by workspace and excludes archived tags by default', () => {
    const data = createSeedData()
    expect(tagsForWorkspace(data, 'ws-acme').some((tag) => tag.name === 'critical')).toBe(true)
    expect(tagsForWorkspace(data, 'ws-nova').every((tag) => tag.workspaceId === 'ws-nova')).toBe(true)
  })

  it('adds and removes tags on workspace scoped objects', () => {
    const data = createSeedData()
    const tagged = addTagToItems(data, 'assets', ['ast-acme-lpmag02'], 'tag-acme-printer')
    expect(tagged.assets.find((asset) => asset.id === 'ast-acme-lpmag02')?.tagIds).toContain('tag-acme-printer')
    const removed = removeTagFromItems(tagged, 'assets', ['ast-acme-lpmag02'], 'tag-acme-printer')
    expect(removed.assets.find((asset) => asset.id === 'ast-acme-lpmag02')?.tagIds).not.toContain('tag-acme-printer')
  })

  it('filters advanced search results by tag', () => {
    const data = addTagToItems(createSeedData(), 'assets', ['ast-acme-lpmag02'], 'tag-acme-printer')
    const results = advancedSearchWorkspace(data, 'ws-acme', 'LP-MAG-02', { tagIds: ['tag-acme-printer'] })

    expect(results).toHaveLength(1)
    expect(results[0].title).toBe('LP-MAG-02')
    expect(advancedSearchWorkspace(data, 'ws-nova', 'LP-MAG-02', { tagIds: ['tag-acme-printer'] })).toHaveLength(0)
  })

  it('bulk adds tags to selected assets', () => {
    const data = createSeedData()
    const next = bulkAddTagItems(data, 'assets', ['ast-acme-lpmag02', 'ast-acme-fw01'], 'tag-acme-critical')

    expect(next.assets.find((asset) => asset.id === 'ast-acme-lpmag02')?.tagIds).toContain('tag-acme-critical')
    expect(next.assets.find((asset) => asset.id === 'ast-acme-fw01')?.tagIds).toContain('tag-acme-critical')
  })

  it('exports and imports workspace scoped tags and saved views', () => {
    const data = createSeedData()
    const workspace = exportWorkspaceData(data, 'ws-acme')
    const all = exportAllData(data)
    const imported = importBackupPayload(workspace)

    expect(workspace.data.tags.every((tag) => tag.workspaceId === 'ws-acme')).toBe(true)
    expect(workspace.data.savedViews.every((view) => view.workspaceId === 'ws-acme')).toBe(true)
    expect(all.data.tags.length).toBeGreaterThan(workspace.data.tags.length)
    expect(imported.tags.some((tag) => tag.name === 'critical')).toBe(true)
  })

  it('adds tags and saved views overview files to full workspace packs', () => {
    const pack = buildDocumentationPack(createSeedData(), { workspaceId: 'ws-acme', packType: 'full-workspace' })
    expect(getPackFileNames(pack)).toContain('24_tags.md')
    expect(getPackFileNames(pack)).toContain('25_saved_views.md')
  })

  it('keeps the tags of an IP record and drops those of another workspace', () => {
    const seed = createSeedData()
    const foreign = seed.tags.find((tag) => tag.workspaceId === 'ws-nova')!.id
    const record = {
      id: 'ip-tagged',
      workspaceId: 'ws-acme',
      ipAddress: '192.168.40.88',
      status: 'used' as const,
      subnetId: '',
      linkedAssetId: '',
      linkedNetworkObjectId: '',
      linkedServiceIds: [],
      notes: '',
      tagIds: ['tag-acme-critical', foreign],
      createdAt: seed.tags[0].createdAt,
      updatedAt: seed.tags[0].updatedAt,
    }

    expect(createSeedData({ ipAddressRecords: [record] }).ipAddressRecords[0].tagIds).toEqual(['tag-acme-critical'])
  })
})
