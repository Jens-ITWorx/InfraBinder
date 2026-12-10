import { currentBrowserStorageScope, scopedStorageName } from './browserStorageScope'

export interface StorageAdapter {
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T): Promise<void>
  remove(key: string): Promise<void>
}

interface BrowserStorageAdapter extends StorageAdapter {
  initialize<T>(key: string, value: T): Promise<void>
}
export const DATA_STORAGE_KEY = 'infrabinder-data-v2'

export function createMemoryStorage(initial: Record<string, unknown> = {}): StorageAdapter {
  const values = new Map(Object.entries(initial))
  return {
    async get<T>(key: string) {
      return (values.has(key) ? values.get(key) : null) as T | null
    },
    async set<T>(key: string, value: T) {
      values.set(key, structuredClone(value))
    },
    async remove(key: string) {
      values.delete(key)
    },
  }
}

export function createBrowserStorage(scope = currentBrowserStorageScope()): BrowserStorageAdapter {
  const fallback = createLocalStorageAdapter(scope)
  if (typeof indexedDB === 'undefined') return fallback
  return createIndexedDbAdapter(fallback, scopedStorageName('infrabinder-local-first', scope))
}

function createLocalStorageAdapter(scope: ReturnType<typeof currentBrowserStorageScope>): BrowserStorageAdapter {
  return {
    async get<T>(key: string) {
      const value = localStorage.getItem(scopedStorageName(key, scope))
      return value ? (JSON.parse(value) as T) : null
    },
    async set<T>(key: string, value: T) {
      localStorage.setItem(scopedStorageName(key, scope), JSON.stringify(value))
    },
    async initialize<T>(key: string, value: T) {
      const name = scopedStorageName(key, scope)
      if (localStorage.getItem(name) === null) localStorage.setItem(name, JSON.stringify(value))
    },
    async remove(key: string) {
      localStorage.removeItem(scopedStorageName(key, scope))
    },
  }
}

function createIndexedDbAdapter(fallback: BrowserStorageAdapter, dbName: string): BrowserStorageAdapter {
  const storeName = 'documents'

  const openDb = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(dbName, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore(storeName)
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })

  const run = async <T>(mode: IDBTransactionMode, handler: (store: IDBObjectStore) => IDBRequest<T>) => {
    const db = await openDb()
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(storeName, mode)
        const request = handler(transaction.objectStore(storeName))
        transaction.oncomplete = () => resolve(request.result)
        transaction.onabort = () => reject(transaction.error)
        request.onerror = () => reject(request.error)
      })
    } finally {
      db.close()
    }
  }

  return {
    async get<T>(key: string) {
      const fallbackValue = await fallback.get<T>(key).catch(() => null)
      if (fallbackValue !== null) return fallbackValue
      try {
        const value = await run('readonly', (store) => store.get(key)) as T | undefined
        return value ?? fallback.get<T>(key)
      } catch {
        return fallback.get<T>(key)
      }
    },
    async set<T>(key: string, value: T) {
      // Once a committed fallback exists it is the authoritative copy, even
      // when an older IndexedDB row becomes readable again after a failure.
      if (await fallback.get(key).catch(() => null) !== null) {
        await fallback.set(key, value)
        return
      }
      try {
        await run('readwrite', (store) => store.put(value, key))
      } catch {
        await fallback.set(key, value)
      }
    },
    async remove(key: string) {
      // Keep the authoritative copy until deletion of any stale row commits.
      await run('readwrite', (store) => store.delete(key))
      await fallback.remove(key)
    },
    async initialize<T>(key: string, value: T) {
      const db = await openDb().catch(() => null)
      if (!db) {
        await fallback.initialize(key, value)
        return
      }
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction(storeName, 'readwrite')
          const store = transaction.objectStore(storeName)
          const existing = store.getKey(key)
          existing.onsuccess = () => {
            if (existing.result === undefined) store.put(value, key)
          }
          transaction.oncomplete = () => resolve()
          transaction.onabort = () => reject(transaction.error)
        })
      } finally {
        db.close()
      }
    },
  }
}
