import type { EntityCollection, LocalFirstData } from '../types/dataContracts'
import { DATA_STORAGE_KEY, createBrowserStorage, type StorageAdapter } from './storage'
import { normalizeInfraData } from './repositoryNormalization'
import { enrichHomelabLiveInventory } from './repositoryEnrichment'
import { createDemoSeedData } from './demoSeed'
import { applyWorkspaceData, purgeWorkspaceData } from './workspaceInjection'
import type { Entity } from './repositoryTypes'

export type RepositoryOptions = {
  /**
   * Optional source dataset used to backfill missing Homelab live-inventory
   * records for locally-stored Homelab data. The runtime app leaves this unset
   * because Homelab is served fresh by the backend; it exists for tests and for
   * migrating pre-existing local Homelab snapshots.
   */
  enrichmentSeedProvider?: () => LocalFirstData | Promise<LocalFirstData>
}

export function createRepository(
  storage: StorageAdapter = createBrowserStorage(),
  options: RepositoryOptions = {},
) {
  const saveAllData = async (data: LocalFirstData) => {
    const normalized = normalizeInfraData(data)
    await storage.set(DATA_STORAGE_KEY, normalized)
    return normalized
  }

  const loadAllData = async () => {
    const stored = await storage.get<Partial<LocalFirstData>>(DATA_STORAGE_KEY)
    if (!stored) {
      const seed = createDemoSeedData()
      await storage.set(DATA_STORAGE_KEY, seed)
      return seed
    }
    const normalized = normalizeInfraData(stored)
    if (options.enrichmentSeedProvider) {
      const enrichmentSeed = await options.enrichmentSeedProvider()
      const enriched = enrichHomelabLiveInventory(normalized, enrichmentSeed)
      const next = enriched.addedCount ? normalizeInfraData(enriched.data) : normalized
      await storage.set(DATA_STORAGE_KEY, next)
      return next
    }
    await storage.set(DATA_STORAGE_KEY, normalized)
    return normalized
  }

  const saveEntity = async <T extends Entity>(collection: EntityCollection, entity: T) => {
    const data = await loadAllData()
    const current = data[collection] as Entity[]
    const now = new Date().toISOString()
    const existing = current.find((item) => item.id === entity.id)
    const nextEntity = {
      ...existing,
      ...entity,
      createdAt: entity.createdAt ?? existing?.createdAt ?? now,
      updatedAt: now,
    } as Entity
    const nextItems = existing ? current.map((item) => (item.id === entity.id ? nextEntity : item)) : [nextEntity, ...current]
    return saveAllData({ ...data, [collection]: nextItems })
  }

  const archiveEntity = async (collection: EntityCollection, id: string) => {
    const data = await loadAllData()
    const now = new Date().toISOString()
    const current = data[collection] as Entity[]
    return saveAllData({
      ...data,
      [collection]: current.map((item) => (item.id === id ? { ...item, archivedAt: now, updatedAt: now } : item)),
    })
  }

  const deleteEntity = async (collection: EntityCollection, id: string) => {
    const data = await loadAllData()
    const current = data[collection] as Entity[]
    return saveAllData({ ...data, [collection]: current.filter((item) => item.id !== id) })
  }

  const restoreSampleData = async () => {
    const seed = createDemoSeedData()
    await storage.set(DATA_STORAGE_KEY, seed)
    return seed
  }

  /**
   * Merges a backend-served workspace dataset (e.g. Homelab) into the local
   * store, replacing any existing records for that workspace. Only used once an
   * account has been confirmed entitled to the workspace by the backend.
   */
  const applyWorkspaceDataset = async (workspaceId: string, dataset: Partial<LocalFirstData>) => {
    const data = await loadAllData()
    return saveAllData(applyWorkspaceData(data, workspaceId, dataset))
  }

  /** Removes every record for a workspace from the local store (e.g. on logout). */
  const clearWorkspaceData = async (workspaceId: string) => {
    const data = await loadAllData()
    return saveAllData(purgeWorkspaceData(data, workspaceId))
  }

  return {
    loadAllData,
    saveAllData,
    saveEntity,
    archiveEntity,
    deleteEntity,
    resetDemoData: restoreSampleData,
    restoreSampleData,
    applyWorkspaceDataset,
    clearWorkspaceData,
  }
}
