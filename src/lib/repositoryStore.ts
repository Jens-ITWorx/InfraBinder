import type { EntityCollection, LocalFirstData } from '../types/dataContracts'
import { DATA_STORAGE_KEY, createBrowserStorage, type StorageAdapter } from './storage'
import { normalizeInfraData } from './repositoryNormalization'
import { enrichHomelabLiveInventory } from './repositoryEnrichment'
import { createDemoSeedData } from './demoSeed'
import { applyWorkspaceData, extractWorkspaceData, hasWorkspaceData, purgeWorkspaceData } from './workspaceInjection'
import type { Entity } from './repositoryTypes'
import { countChangedRecords, mergeLocalChanges } from './storeMerge'

export type RepositoryOptions = {
  /**
   * Optional source dataset used to backfill missing Homelab live-inventory
   * records for locally-stored Homelab data. The runtime app leaves this unset
   * because Homelab is served fresh by the backend; it exists for tests and for
   * migrating pre-existing local Homelab snapshots.
   */
  enrichmentSeedProvider?: () => LocalFirstData | Promise<LocalFirstData>
}

/** The last dataset the gateway served for a workspace; local edits are measured against it. */
export const servedDatasetKey = (workspaceId: string) => `infrabinder-served-${workspaceId}`

export function createRepository(
  storage: StorageAdapter = createBrowserStorage(),
  options: RepositoryOptions = {},
) {
  let knownRevision = 0

  const readStored = async () => {
    const { value, revision, other } = await storage.read<Partial<LocalFirstData>>(DATA_STORAGE_KEY)
    if (!value || !other) return { value, revision }
    return { value: mergeLocalChanges({} as LocalFirstData, normalizeInfraData(value), normalizeInfraData(other)), revision }
  }

  const loadAllData = async (): Promise<LocalFirstData> => {
    const stored = await readStored()
    if (!stored.value) {
      const seed = createDemoSeedData()
      const written = await storage.compareAndSet(DATA_STORAGE_KEY, seed, stored.revision)
      if (written === null) return loadAllData()
      knownRevision = written
      return seed
    }
    knownRevision = stored.revision
    const normalized = normalizeInfraData(stored.value)
    if (!options.enrichmentSeedProvider) return normalized
    const enriched = enrichHomelabLiveInventory(normalized, await options.enrichmentSeedProvider())
    return enriched.addedCount ? saveAllData(enriched.data) : normalized
  }

  /** Replaces the whole store, whatever another tab wrote in the meantime. */
  const saveAllData = async (data: LocalFirstData) => {
    const normalized = normalizeInfraData(data)
    for (;;) {
      const { revision } = await storage.read(DATA_STORAGE_KEY)
      const written = await storage.compareAndSet(DATA_STORAGE_KEY, normalized, revision)
      if (written === null) continue
      knownRevision = written
      return normalized
    }
  }

  /**
   * Saves the difference between `base` (what this tab last loaded or saved)
   * and `mine`. When another tab has written since, both sets of changes are
   * merged. The result is what the store now holds.
   */
  const commitChanges = async (base: LocalFirstData, mine: LocalFirstData) => {
    let candidate = normalizeInfraData(mine)
    let expected = knownRevision
    for (;;) {
      const written = await storage.compareAndSet(DATA_STORAGE_KEY, candidate, expected)
      if (written !== null) {
        knownRevision = written
        return candidate
      }
      const stored = await readStored()
      expected = stored.revision
      candidate = stored.value
        ? normalizeInfraData(mergeLocalChanges(base, mine, normalizeInfraData(stored.value)))
        : normalizeInfraData(mine)
    }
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

  const restoreSampleData = () => saveAllData(createDemoSeedData())

  /**
   * Brings a backend-served workspace (Homelab) up to date in `current`. Local
   * edits made since the previous dataset are kept: only what the gateway
   * itself changed is replaced. Used only once the backend has confirmed that
   * the account is entitled to the workspace.
   */
  const applyWorkspaceDataset = async (current: LocalFirstData, workspaceId: string, dataset: Partial<LocalFirstData>, base = current) => {
    const now = new Date().toISOString()
    const key = servedDatasetKey(workspaceId)
    // Not here (any more): there are no local edits, so the whole dataset is new.
    const previous = hasWorkspaceData(current, workspaceId) ? await storage.get<Partial<LocalFirstData>>(key) : null
    const served = normalizeInfraData(applyWorkspaceData(current, workspaceId, dataset), now)
    const next = previous
      ? normalizeInfraData(mergeLocalChanges(applyWorkspaceData(current, workspaceId, previous), current, served), now)
      : served
    const saved = await commitChanges(base, next)
    await storage.set(key, extractWorkspaceData(served, workspaceId))
    return saved
  }

  /** Removes a workspace and its served copy from the local store, e.g. on sign-out. */
  const clearWorkspaceData = async (workspaceId: string) => {
    const data = await loadAllData()
    const saved = await saveAllData(purgeWorkspaceData(data, workspaceId))
    await storage.remove(servedDatasetKey(workspaceId))
    return saved
  }

  /** Counts records in a served workspace that differ from what the gateway sent. */
  const countLocalWorkspaceEdits = async (data: LocalFirstData, workspaceId: string) => {
    const served = hasWorkspaceData(data, workspaceId) && await storage.get<Partial<LocalFirstData>>(servedDatasetKey(workspaceId))
    return served ? countChangedRecords(served, extractWorkspaceData(data, workspaceId)) : 0
  }

  return {
    loadAllData,
    saveAllData,
    commitChanges,
    saveEntity,
    archiveEntity,
    deleteEntity,
    resetDemoData: restoreSampleData,
    restoreSampleData,
    applyWorkspaceDataset,
    clearWorkspaceData,
    countLocalWorkspaceEdits,
  }
}
