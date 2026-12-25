import { describe, expect, it } from 'vitest'
import type { Attachment } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { createDemoSeedData } from './demoSeed'
import { normalizeInfraData } from './repositoryNormalization'

const seed = createDemoSeedData()
const archivedAt = '2026-12-01T00:00:00.000Z'
const asset = seed.assets.find((item) => item.id === 'ast-acme-lpmag02')!
const attachment = (patch: Partial<Attachment> = {}): Attachment => ({
  id: 'att-photo', workspaceId: asset.workspaceId, linkedObjectType: 'asset', linkedObjectId: asset.id,
  fileName: 'photo.jpg', fileType: 'image/jpeg', fileSize: 10, description: '', category: 'asset_photo', ...patch,
}) as Attachment
const patchAsset = (data: LocalFirstData, patch: Partial<typeof asset>) =>
  normalizeInfraData({ ...data, assets: data.assets.map((item) => item.id === asset.id ? { ...item, ...patch } : item) })

describe('archiving keeps what belongs to a record', () => {
  it('keeps attachments of an archived asset and its links after a restore', () => {
    const start = normalizeInfraData({ ...seed, attachments: [attachment()] })
    const archived = patchAsset(start, { archivedAt })
    expect(archived.attachments).toHaveLength(1)
    const restored = patchAsset(archived, { archivedAt: undefined })
    expect(restored.attachments).toEqual(start.attachments)
  })

  it('keeps attachments of an archived workspace', () => {
    const data = normalizeInfraData({
      ...seed,
      attachments: [attachment({ linkedObjectType: 'workspace', linkedObjectId: asset.workspaceId })],
      workspaces: seed.workspaces.map((item) => item.id === asset.workspaceId ? { ...item, archivedAt } : item),
    })
    expect(data.attachments).toHaveLength(1)
  })

  it('still drops attachments whose record no longer exists', () => {
    expect(normalizeInfraData({ ...seed, attachments: [attachment({ linkedObjectId: 'gone' })] }).attachments).toEqual([])
  })

  it('keeps capture links to a record while that record is archived', () => {
    const notes = [{ ...seed.captureNotes[0], workspaceId: asset.workspaceId, linkedObjectIds: [asset.id] }]
    const archived = patchAsset(normalizeInfraData({ ...seed, captureNotes: notes }), { archivedAt })
    expect(archived.captureNotes[0].linkedObjectIds).toEqual([asset.id])
  })
})

describe('deleting and moving', () => {
  it('keeps the locations of a missing site, without a site', () => {
    const site = seed.sites.find((item) => seed.locations.some((location) => location.siteId === item.id))!
    const affected = seed.locations.filter((item) => item.siteId === site.id).map((item) => item.id)
    const next = normalizeInfraData({ ...seed, sites: seed.sites.filter((item) => item.id !== site.id) })
    const kept = next.locations.filter((item) => affected.includes(item.id))
    expect(kept).toHaveLength(affected.length)
    expect(kept.every((item) => item.siteId === '')).toBe(true)
  })

  it('moves an asset and its services out of the previous site and location', () => {
    const sites = seed.sites.filter((item) => item.workspaceId === asset.workspaceId)
    const other = sites.find((item) => item.id !== asset.siteId) ?? { ...sites[0], id: 'site-other', name: 'Other', assetIds: [], serviceIds: [] }
    const start = normalizeInfraData({
      ...seed,
      sites: [...seed.sites.filter((item) => item.id !== other.id), other],
      services: [{ ...seed.services[0], id: 'srv-only-here', workspaceId: asset.workspaceId, assetIds: [asset.id] }, ...seed.services],
    })
    expect(start.sites.find((item) => item.id === asset.siteId)?.serviceIds).toContain('srv-only-here')
    const moved = patchAsset(start, { siteId: other.id, locationId: '' })
    const from = moved.sites.find((item) => item.id === asset.siteId)!
    const to = moved.sites.find((item) => item.id === other.id)!
    expect(from.assetIds).not.toContain(asset.id)
    expect(from.serviceIds).not.toContain('srv-only-here')
    expect(to.assetIds).toContain(asset.id)
    expect(to.serviceIds).toContain('srv-only-here')
    expect(moved.locations.find((item) => item.id === asset.locationId)?.assetIds).not.toContain(asset.id)
  })

  it('keeps a service that was linked to a site by hand', () => {
    const service = { ...seed.services[0], id: 'srv-cloud', workspaceId: asset.workspaceId, assetIds: [] }
    const start = normalizeInfraData({
      ...seed,
      services: [service, ...seed.services],
      sites: seed.sites.map((item) => item.id === asset.siteId ? { ...item, serviceIds: [...(item.serviceIds ?? []), service.id] } : item),
    })
    expect(normalizeInfraData(start).sites.find((item) => item.id === asset.siteId)?.serviceIds).toContain(service.id)
  })
})

describe('links and ids', () => {
  it('drops the link to a deleted user, site or location from assets and users', () => {
    const data = createDemoSeedData()
    const user = data.users.find((item) => item.siteId && item.locationId)!
    const asset = { ...data.assets.find((item) => item.workspaceId === user.workspaceId)!, assignedUserId: 'gone' }
    const cleaned = normalizeInfraData({ ...data, assets: [asset], users: [{ ...user, siteId: 'gone', locationId: 'gone' }] } as LocalFirstData)
    expect(cleaned.assets[0].assignedUserId).toBe('')
    expect(cleaned.users[0]).toMatchObject({ siteId: '', locationId: '' })
  })

  it('keeps known-issue links to network objects and explicit cable ends inside the workspace', () => {
    const [a, b] = seed.networkObjects.filter((item) => item.workspaceId === asset.workspaceId)
    const foreign = seed.networkObjects.find((item) => item.workspaceId !== asset.workspaceId)!
    const issue = seed.knownIssues.find((item) => item.workspaceId === asset.workspaceId)!
    const data = normalizeInfraData({
      ...seed,
      knownIssues: [{ ...issue, linkedObjectIds: [a.id, foreign.id] }],
      networkObjects: seed.networkObjects.map((item) => item.id === a.id ? { ...item, connectedNetworkObjectId: b.id }
        : item.id === b.id ? { ...item, connectedNetworkObjectId: foreign.id } : item),
    })
    expect(data.knownIssues[0].linkedObjectIds).toEqual([a.id])
    expect(data.networkObjects.find((item) => item.id === a.id)?.connectedNetworkObjectId).toBe(b.id)
    expect(data.networkObjects.find((item) => item.id === b.id)?.connectedNetworkObjectId).toBe('')
  })

  it('gives records that share an id their own id and changes nothing on the next load', () => {
    const twins = [asset, { ...asset, name: 'Laptop 2' }, { ...asset, name: 'Laptop 3' }]
    const repaired = normalizeInfraData({ ...seed, assets: twins }, archivedAt)
    expect(new Set(repaired.assets.map((item) => item.id)).size).toBe(3)
    expect(repaired.assets.map((item) => item.name)).toEqual([asset.name, 'Laptop 2', 'Laptop 3'])
    expect(repaired.assets[0].id).toBe(asset.id)
    expect(normalizeInfraData(repaired, archivedAt)).toEqual(repaired)
  })
})

it('scales with the number of records instead of its square, because it runs on every save', () => {
  const fastest = (count: number) => {
    const data = normalizeInfraData({ ...seed, assets: Array.from({ length: count }, (_, index) => ({ ...asset, id: `bulk-${index}` })) })
    return Math.min(...Array.from({ length: 5 }, () => {
      const start = performance.now()
      normalizeInfraData(data)
      return performance.now() - start
    }))
  }
  fastest(500)
  // Eight times the records took over forty times as long with nested searches.
  expect(fastest(4000) / fastest(500)).toBeLessThan(24)
})
