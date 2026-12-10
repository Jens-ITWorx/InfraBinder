import { describe, expect, it } from 'vitest'
import {
  buildCommandPaletteItems,
  buildRecentCommandItems,
  commandTargetView,
  mergeRecentCommandIds,
} from './commandPalette'
import { createSeedData } from './repositorySeed'

describe('command palette', () => {
  it('builds workspace-scoped quick open commands without leaking objects from other workspaces', () => {
    const data = createSeedData()
    const items = buildCommandPaletteItems(data, 'ws-acme', 'LP-MAG-02')

    expect(items.some((item) => item.title === 'LP-MAG-02' && item.action.type === 'open_object')).toBe(true)
    expect(items.every((item) => !item.subtitle.includes('Nova Accountancy'))).toBe(true)
  })

  it('includes workspace switch commands for active workspaces', () => {
    const data = createSeedData()
    const items = buildCommandPaletteItems(data, 'ws-acme', 'Nova')

    expect(items).toContainEqual(expect.objectContaining({
      title: 'Switch workspace: Nova Accountancy',
      action: { type: 'open_workspace', workspaceId: 'ws-nova', view: 'dashboard' },
    }))
  })

  it('includes app navigation and quick create commands', () => {
    const data = createSeedData()
    const items = buildCommandPaletteItems(data, 'ws-acme', 'asset')

    expect(items).toContainEqual(expect.objectContaining({
      title: 'Open Assets',
      action: { type: 'set_view', view: 'assets' },
    }))
    expect(items).toContainEqual(expect.objectContaining({
      title: 'Create asset',
      action: { type: 'quick_create', entity: 'asset' },
    }))
  })

  it('exposes saved views from the active workspace only', () => {
    const data = createSeedData()
    const items = buildCommandPaletteItems(data, 'ws-acme', 'Critical')

    expect(items.some((item) => item.action.type === 'open_saved_view' && item.action.savedViewId.startsWith('view-acme'))).toBe(true)
    expect(items.some((item) => item.action.type === 'open_saved_view' && item.action.savedViewId.startsWith('view-nova'))).toBe(false)
  })

  it('maps search result types to their owning view', () => {
    expect(commandTargetView('Asset')).toBe('assets')
    expect(commandTargetView('Known Issue')).toBe('known-issues')
    expect(commandTargetView('Network')).toBe('network')
    expect(commandTargetView('Attachment')).toBe('search')
  })

  it('keeps recent command IDs unique and newest first', () => {
    expect(mergeRecentCommandIds(['view-assets', 'view-settings'], 'view-assets')).toEqual(['view-assets', 'view-settings'])
    expect(mergeRecentCommandIds(['view-assets', 'view-settings'], 'create-asset')).toEqual(['create-asset', 'view-assets', 'view-settings'])
    expect(mergeRecentCommandIds(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b'])
  })

  it('builds recent command items from the current command set and snapshot fallback', () => {
    const data = createSeedData()
    const items = buildCommandPaletteItems(data, 'ws-acme', '')
    const snapshot = buildCommandPaletteItems(data, 'ws-acme', 'LP-MAG-02').find((item) => item.id === 'object-Asset-ast-acme-lpmag02')!
    const recent = buildRecentCommandItems(items, ['view-settings', 'object-Asset-ast-acme-lpmag02', 'create-asset', 'missing-command'], [snapshot])

    expect(recent.map((item) => item.id)).toEqual(['view-settings', 'object-Asset-ast-acme-lpmag02', 'create-asset'])
    expect(recent.every((item) => item.group === 'Recent')).toBe(true)
  })
})
