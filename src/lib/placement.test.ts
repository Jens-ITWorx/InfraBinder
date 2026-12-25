import { describe, expect, it } from 'vitest'
import { movePlacedAssets } from './placement'
import { createSeedData } from './repositorySeed'

describe('placing assets from the site or location form', () => {
  const data = createSeedData()
  const site = data.sites.find((item) => item.id === 'site-acme-hq')!
  const here = data.assets.filter((item) => item.siteId === site.id && !item.archivedAt)
  const elsewhere = data.assets.find((item) => item.workspaceId === 'ws-acme' && item.siteId !== site.id && item.locationId)!

  it('moves a ticked asset to the site and off the location at its old site', () => {
    const next = movePlacedAssets(data, 'siteId', { ...site, assetIds: [...here.map((item) => item.id), elsewhere.id] })
    expect(next.assets.find((item) => item.id === elsewhere.id)).toMatchObject({ siteId: site.id, locationId: '' })
  })

  it('takes an unticked asset off the site and leaves archived assets alone', () => {
    const archived = { ...here[0], id: 'ast-archived', archivedAt: '2026-01-01T00:00:00.000Z' }
    const next = movePlacedAssets({ ...data, assets: [...data.assets, archived] }, 'siteId', { ...site, assetIds: here.slice(1).map((item) => item.id) })

    expect(next.assets.find((item) => item.id === here[0].id)).toMatchObject({ siteId: '', locationId: '' })
    expect(next.assets.find((item) => item.id === here[1].id)!.siteId).toBe(site.id)
    expect(next.assets.find((item) => item.id === 'ast-archived')!.siteId).toBe(site.id)
  })

  it('gives an asset the site of the location it moves to', () => {
    const location = data.locations.find((item) => item.siteId === site.id)!
    const next = movePlacedAssets(data, 'locationId', { ...location, assetIds: [elsewhere.id] })
    expect(next.assets.find((item) => item.id === elsewhere.id)).toMatchObject({ siteId: site.id, locationId: location.id })
  })

  it('leaves the assets untouched when nothing moved', () => {
    expect(movePlacedAssets(data, 'siteId', { ...site, assetIds: here.map((item) => item.id) }).assets).toBe(data.assets)
  })
})
