import { currentBrowserStorageScope, scopedStorageName } from './browserStorageScope'
import type { ImportRollbackSnapshot } from './importSnapshots'
import { SETTINGS_STORAGE_KEY } from './settings'
import { createBrowserStorage } from './storage'

const snapshotStorageKey = 'infrabinder-import-snapshots'

/**
 * Rollback snapshots are full copies of the store. They live in IndexedDB next
 * to the data: inside the localStorage settings two or three of them filled its
 * 5 MB and broke every later save.
 */
export async function loadImportSnapshots(scope = currentBrowserStorageScope()): Promise<ImportRollbackSnapshot[]> {
  const stored = await createBrowserStorage(scope).get<ImportRollbackSnapshot[]>(snapshotStorageKey)
  if (stored) return stored
  const earlier = snapshotsFromSettings(scope)
  // The next change of a setting drops them from the settings record.
  if (earlier.length) await saveImportSnapshots(earlier, scope).catch(() => undefined)
  return earlier
}

export function saveImportSnapshots(snapshots: ImportRollbackSnapshot[], scope = currentBrowserStorageScope()) {
  return createBrowserStorage(scope).set(snapshotStorageKey, snapshots)
}

/** Applies `change` to the list as it is stored now, which another tab may have extended. */
export async function updateImportSnapshots(change: (stored: ImportRollbackSnapshot[]) => ImportRollbackSnapshot[], scope = currentBrowserStorageScope()) {
  const storage = createBrowserStorage(scope)
  for (;;) {
    const { value, revision } = await storage.read<ImportRollbackSnapshot[]>(snapshotStorageKey)
    const next = change(value ?? snapshotsFromSettings(scope))
    if (await storage.compareAndSet(snapshotStorageKey, next, revision) !== null) return next
  }
}

/** Snapshots written by releases that kept them in the settings record. */
function snapshotsFromSettings(scope: ReturnType<typeof currentBrowserStorageScope>) {
  try {
    const settings = JSON.parse(localStorage.getItem(scopedStorageName(SETTINGS_STORAGE_KEY, scope)) ?? '{}') as { importSnapshots?: ImportRollbackSnapshot[] }
    return Array.isArray(settings.importSnapshots) ? settings.importSnapshots.slice(0, 3) : []
  } catch {
    return []
  }
}
