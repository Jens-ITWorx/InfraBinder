import type { Asset, Location, Site } from '../types'
import type { LocalFirstData } from '../types/dataContracts'

/**
 * An asset records its own place. Ticking or unticking it in the form of a site
 * or location therefore has to change the asset, or the choice would not last.
 */
export function movePlacedAssets(data: LocalFirstData, field: 'siteId' | 'locationId', place: Site | Location): LocalFirstData {
  const ticked = new Set(place.assetIds)
  const siteOf = new Map(data.locations.map((location) => [location.id, location.siteId]))
  const now = new Date().toISOString()
  let moved = false
  const assets = data.assets.map((asset): Asset => {
    const isHere = asset[field] === place.id
    if (asset.workspaceId !== place.workspaceId || asset.archivedAt || isHere === ticked.has(asset.id)) return asset
    moved = true
    const locationId = field === 'locationId' ? (isHere ? '' : place.id) : asset.locationId
    const siteId = field === 'siteId' ? (isHere ? '' : place.id) : ('siteId' in place && !isHere ? place.siteId : asset.siteId)
    const locationFits = field === 'locationId' || siteOf.get(locationId) === siteId
    return { ...asset, siteId, locationId: locationFits ? locationId : '', updatedAt: now }
  })
  return moved ? { ...data, assets } : data
}
