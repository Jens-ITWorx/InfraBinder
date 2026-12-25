import { currentBrowserStorageScope, scopedStorageName, type BrowserStorageScope } from './browserStorageScope'

/**
 * `revision` rises with every write, so a stale writer can be detected. `other`
 * is set when the database moved on while this tab had to write to localStorage:
 * both copies then hold work, and the reader has to bring them together.
 */
export type StoredValue<T> = { value: T | null; revision: number; other?: T }

export interface StorageAdapter {
  read<T>(key: string): Promise<StoredValue<T>>
  /** Writes only when the stored revision is still `expected`; returns the new revision, or null when it was not. */
  compareAndSet<T>(key: string, value: T, expected: number): Promise<number | null>
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T): Promise<void>
  remove(key: string): Promise<void>
}

/** `base`: the database revision that the copy already includes. */
type FallbackCopy<T> = { value: T | null; revision: number; base: number }

interface FallbackStorage {
  read<T>(key: string): FallbackCopy<T>
  write<T>(key: string, copy: FallbackCopy<T>): void
  remove(key: string): void
}

export const DATA_STORAGE_KEY = 'infrabinder-data-v2'

/** The store could not be read, and it is unknown whether it holds data. */
export class StorageReadError extends Error {
  constructor(cause: unknown) {
    super('Local InfraBinder data could not be read', { cause })
    this.name = 'StorageReadError'
  }
}

export function createMemoryStorage(initial: Record<string, unknown> = {}): StorageAdapter {
  const values = new Map(Object.entries(initial).map(([key, value]) => [key, { value, revision: 0 } as StoredValue<unknown>]))
  return withConvenienceMethods({
    async read<T>(key: string) {
      return structuredClone(values.get(key) ?? { value: null, revision: 0 }) as StoredValue<T>
    },
    async compareAndSet<T>(key: string, value: T, expected: number) {
      if ((values.get(key)?.revision ?? 0) !== expected) return null
      values.set(key, { value: structuredClone(value), revision: expected + 1 })
      return expected + 1
    },
    async remove(key: string) {
      values.delete(key)
    },
  })
}

export function createBrowserStorage(scope = currentBrowserStorageScope()): StorageAdapter {
  const fallback = createLocalStorageFallback(scope)
  if (typeof indexedDB === 'undefined') return createFallbackAdapter(fallback)
  return createIndexedDbAdapter(fallback, scope)
}

function withConvenienceMethods(adapter: Pick<StorageAdapter, 'read' | 'compareAndSet' | 'remove'>): StorageAdapter {
  return {
    ...adapter,
    async get<T>(key: string) {
      return (await adapter.read<T>(key)).value
    },
    async set<T>(key: string, value: T) {
      for (;;) {
        const { revision } = await adapter.read<T>(key)
        if (await adapter.compareAndSet(key, value, revision) !== null) return
      }
    },
  }
}

const revisionKey = (key: string) => `${key}:revision`
const baseKey = (key: string) => `${key}:base`
const storeMarkerKey = 'infrabinder-store-present'

function createLocalStorageFallback(scope: BrowserStorageScope): FallbackStorage {
  const name = (key: string) => scopedStorageName(key, scope)
  return {
    read<T>(key: string) {
      const value = localStorage.getItem(name(key))
      return {
        value: value ? JSON.parse(value) as T : null,
        revision: Number(localStorage.getItem(name(revisionKey(key)))) || 0,
        base: Number(localStorage.getItem(name(baseKey(key)))) || 0,
      }
    },
    write<T>(key: string, { value, revision, base }: FallbackCopy<T>) {
      localStorage.setItem(name(key), JSON.stringify(value))
      localStorage.setItem(name(revisionKey(key)), String(revision))
      localStorage.setItem(name(baseKey(key)), String(base))
    },
    remove(key: string) {
      localStorage.removeItem(name(key))
      localStorage.removeItem(name(revisionKey(key)))
      localStorage.removeItem(name(baseKey(key)))
    },
  }
}

function createFallbackAdapter(fallback: FallbackStorage): StorageAdapter {
  return withConvenienceMethods({
    async read<T>(key: string) {
      const { value, revision } = fallback.read<T>(key)
      return { value, revision }
    },
    async compareAndSet<T>(key: string, value: T, expected: number) {
      if (fallback.read(key).revision !== expected) return null
      fallback.write(key, { value, revision: expected + 1, base: expected })
      return expected + 1
    },
    async remove(key: string) {
      fallback.remove(key)
    },
  })
}

function createIndexedDbAdapter(fallback: FallbackStorage, scope: BrowserStorageScope): StorageAdapter {
  const storeName = 'documents'
  const markerName = scopedStorageName(storeMarkerKey, scope)

  const openDb = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(scopedStorageName('infrabinder-local-first', scope), 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore(storeName)
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })

  /** Runs `work` in one transaction and resolves with its result after the commit. */
  const run = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, done: (result: T) => void) => void) => {
    const db = await openDb()
    try {
      return await new Promise<T>((resolve, reject) => {
        let result: T
        const transaction = db.transaction(storeName, mode)
        transaction.oncomplete = () => resolve(result)
        transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
        work(transaction.objectStore(storeName), (value) => { result = value })
      })
    } finally {
      db.close()
    }
  }

  const readFallback = <T>(key: string): FallbackCopy<T> => {
    try {
      return fallback.read<T>(key)
    } catch {
      return { value: null, revision: 0, base: 0 }
    }
  }

  const hasDiverged = (copy: FallbackCopy<unknown>, stored: number) => copy.value !== null && stored > copy.base

  /** Two diverged copies get a revision that neither of their writers knows, so both have to read first. */
  const currentRevision = (copy: FallbackCopy<unknown>, stored: number) => {
    if (copy.value === null) return stored
    return hasDiverged(copy, stored) ? copy.revision + stored : copy.revision
  }

  /** Any earlier sign of use means "unreadable" must not be mistaken for "empty". */
  const mayHoldData = () => {
    try {
      return localStorage.getItem(markerName) !== null || localStorage.getItem(scopedStorageName('infrabinder-settings-v1', scope)) !== null
    } catch {
      return true
    }
  }

  const readDatabase = <T>(key: string) => run<StoredValue<T>>('readonly', (store, done) => {
    const row = store.get(key)
    const revision = store.get(revisionKey(key))
    revision.onsuccess = () => done({ value: (row.result as T | undefined) ?? null, revision: Number(revision.result) || 0 })
  })

  return withConvenienceMethods({
    async read<T>(key: string) {
      const copy = readFallback<T>(key)
      let stored: StoredValue<T>
      try {
        stored = await readDatabase<T>(key)
      } catch (error) {
        if (copy.value === null && mayHoldData()) throw new StorageReadError(error)
        return { value: copy.value, revision: copy.revision }
      }
      // The next successful database write removes the fallback copy, so while
      // it exists it holds the newest work.
      if (copy.value === null) return stored
      const revision = currentRevision(copy, stored.revision)
      return hasDiverged(copy, stored.revision) && stored.value !== null
        ? { value: copy.value, revision, other: stored.value }
        : { value: copy.value, revision }
    },
    async compareAndSet<T>(key: string, value: T, expected: number) {
      const copy = readFallback<T>(key)
      try {
        const written = await run<number | null>('readwrite', (store, done) => {
          const current = store.get(revisionKey(key))
          current.onsuccess = () => {
            if (currentRevision(copy, Number(current.result) || 0) !== expected) {
              done(null)
              return
            }
            store.put(value, key)
            store.put(expected + 1, revisionKey(key))
            done(expected + 1)
          }
        })
        if (written !== null) {
          rememberStore(markerName)
          fallback.remove(key)
        }
        return written
      } catch {
        if (copy.value !== null && copy.revision > expected) return null
        fallback.write(key, { value, revision: expected + 1, base: copy.value !== null && copy.revision === expected ? copy.base : expected })
        return expected + 1
      }
    },
    async remove(key: string) {
      // Keep the authoritative copy until deletion of any stale row commits.
      await run<void>('readwrite', (store) => {
        store.delete(key)
        store.delete(revisionKey(key))
      })
      fallback.remove(key)
    },
  })
}

function rememberStore(markerName: string) {
  try {
    if (localStorage.getItem(markerName) === null) localStorage.setItem(markerName, '1')
  } catch {
    // Without the marker a later read failure is only reported less strictly.
  }
}
