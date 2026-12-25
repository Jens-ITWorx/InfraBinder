/**
 * In-memory stand-ins for IndexedDB and localStorage, used only by tests. They
 * cover the calls InfraBinder makes and can fail on demand, which a real
 * browser does not do reproducibly.
 */
type Request = { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void }

export function createFakeIndexedDb() {
  const databases = new Map<string, Map<string, { rows: Map<string, unknown>; keyPath?: string }>>()
  let failingOpens = 0
  let failingPuts = 0
  let putCount = 0

  const open = (name: string) => {
    const request: Request = {}
    setTimeout(() => {
      if (failingOpens > 0) {
        failingOpens -= 1
        request.error = new Error('IndexedDB open failed')
        request.onerror?.()
        return
      }
      const isNew = !databases.has(name)
      if (isNew) databases.set(name, new Map())
      request.result = createDatabase(databases.get(name)!)
      if (isNew) request.onupgradeneeded?.()
      request.onsuccess?.()
    })
    return request
  }

  // Transactions on one database run one after another, as in a browser.
  const queues = new WeakMap<object, Promise<void>>()

  const createDatabase = (stores: Map<string, { rows: Map<string, unknown>; keyPath?: string }>) => ({
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string, options?: { keyPath?: string }) => { stores.set(name, { rows: new Map(), keyPath: options?.keyPath }) },
    close: () => undefined,
    transaction: () => {
      const operations: Array<() => void> = []
      const transaction: { error?: unknown; oncomplete?: () => void; onabort?: () => void; objectStore: (name: string) => unknown } = {
        objectStore: (name) => {
          const store = stores.get(name)!
          const enqueue = (run: () => unknown) => {
            const request: Request = {}
            operations.push(() => {
              request.result = run()
              request.onsuccess?.()
            })
            return request
          }
          return {
            get: (key: string) => enqueue(() => structuredClone(store.rows.get(key))),
            getKey: (key: string) => enqueue(() => store.rows.has(key) ? key : undefined),
            getAllKeys: () => enqueue(() => [...store.rows.keys()]),
            getAll: () => enqueue(() => [...store.rows.values()].map((row) => structuredClone(row))),
            put: (value: Record<string, string>, key?: string) => {
              const copy = structuredClone(value)
              return enqueue(() => {
                putCount += 1
                if (failingPuts > 0) {
                  failingPuts -= 1
                  throw new Error('QuotaExceededError')
                }
                staged.push(() => store.rows.set(key ?? copy[store.keyPath!], copy))
              })
            },
            delete: (key: string) => enqueue(() => { staged.push(() => store.rows.delete(key)) }),
          }
        },
      }
      const staged: Array<() => void> = []
      const previous = queues.get(stores) ?? Promise.resolve()
      queues.set(stores, previous.then(() => new Promise<void>((resolve) => setTimeout(() => {
        try {
          while (operations.length) operations.shift()!()
          staged.forEach((apply) => apply())
          transaction.oncomplete?.()
        } catch (error) {
          transaction.error = error
          transaction.onabort?.()
        }
        resolve()
      }))))
      return transaction
    },
  })

  return {
    factory: { open } as unknown as IDBFactory,
    failNextOpens: (count: number) => { failingOpens = count },
    failNextPuts: (count: number) => { failingPuts = count },
    writes: () => putCount,
  }
}

export function createFakeLocalStorage() {
  const entries = new Map<string, string>()
  let failing = false
  return {
    storage: {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (failing) throw new Error('QuotaExceededError')
        entries.set(key, String(value))
      },
      removeItem: (key: string) => { entries.delete(key) },
    } as Storage,
    entries,
    failWrites: (value: boolean) => { failing = value },
  }
}
