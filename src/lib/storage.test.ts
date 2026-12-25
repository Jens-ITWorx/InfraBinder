import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRepository } from './repositoryStore'
import { SETTINGS_STORAGE_KEY } from './settings'
import { createBrowserStorage, DATA_STORAGE_KEY, StorageReadError } from './storage'
import { createFakeIndexedDb, createFakeLocalStorage } from './testing/fakeBrowserStorage'

let idb: ReturnType<typeof createFakeIndexedDb>
let local: ReturnType<typeof createFakeLocalStorage>

beforeEach(() => {
  idb = createFakeIndexedDb()
  local = createFakeLocalStorage()
  vi.stubGlobal('indexedDB', idb.factory)
  vi.stubGlobal('localStorage', local.storage)
})
afterEach(() => vi.unstubAllGlobals())

const customer = 'Synthetic customer'
async function storeCustomer() {
  const repository = createRepository(createBrowserStorage('homelab'))
  const data = await repository.loadAllData()
  const saved = await repository.commitChanges(data, {
    ...data,
    workspaces: data.workspaces.map((item, index) => index ? item : { ...item, name: customer }),
  })
  return saved.workspaces[0].name
}

describe('browser storage failures', () => {
  it('reports an unreadable store instead of replacing it with sample data', async () => {
    expect(await storeCustomer()).toBe(customer)
    idb.failNextOpens(1)
    await expect(createRepository(createBrowserStorage('homelab')).loadAllData()).rejects.toBeInstanceOf(StorageReadError)
    expect(local.storage.getItem(DATA_STORAGE_KEY)).toBeNull()
    const reopened = await createRepository(createBrowserStorage('homelab')).loadAllData()
    expect(reopened.workspaces[0].name).toBe(customer)
  })

  it('treats earlier settings as proof that a store may exist', async () => {
    local.storage.setItem(SETTINGS_STORAGE_KEY, '{"dataVersion":2,"lastSavedAt":"2026-12-01T00:00:00.000Z"}')
    idb.failNextOpens(1)
    await expect(createBrowserStorage('homelab').get(DATA_STORAGE_KEY)).rejects.toBeInstanceOf(StorageReadError)
  })

  it('still starts in a browser that never had IndexedDB, and keeps the fallback copy', async () => {
    idb.failNextOpens(Number.POSITIVE_INFINITY)
    expect(await storeCustomer()).toBe(customer)
    const reopened = await createRepository(createBrowserStorage('homelab')).loadAllData()
    expect(reopened.workspaces[0].name).toBe(customer)
  })

  it('does not rewrite the store while loading unchanged data', async () => {
    await storeCustomer()
    const before = idb.writes()
    await createRepository(createBrowserStorage('homelab')).loadAllData()
    expect(idb.writes()).toBe(before)
  })

  it('returns to IndexedDB after a temporary write failure and drops the fallback copy', async () => {
    const repository = createRepository(createBrowserStorage('homelab'))
    const data = await repository.loadAllData()
    idb.failNextPuts(1)
    const first = await repository.commitChanges(data, { ...data, captureNotes: [{ ...data.captureNotes[0], id: 'n1' }, ...data.captureNotes] })
    expect(local.storage.getItem(DATA_STORAGE_KEY)).not.toBeNull()
    await repository.commitChanges(first, { ...first, captureNotes: [{ ...data.captureNotes[0], id: 'n2' }, ...first.captureNotes] })
    expect(local.storage.getItem(DATA_STORAGE_KEY)).toBeNull()
    const reopened = await createRepository(createBrowserStorage('homelab')).loadAllData()
    expect(reopened.captureNotes.slice(0, 2).map((item) => item.id)).toEqual(['n2', 'n1'])
  })

  it('rejects the save when neither store accepts it', async () => {
    const repository = createRepository(createBrowserStorage('homelab'))
    const data = await repository.loadAllData()
    idb.failNextPuts(1)
    local.failWrites(true)
    await expect(repository.commitChanges(data, { ...data, assets: [] })).rejects.toThrow()
    local.failWrites(false)
    expect((await createRepository(createBrowserStorage('homelab')).loadAllData()).assets).toHaveLength(data.assets.length)
  })
})

describe('two tabs on one store', () => {
  it('keeps the edits of both tabs', async () => {
    const tabA = createRepository(createBrowserStorage('homelab'))
    const tabB = createRepository(createBrowserStorage('homelab'))
    const a = await tabA.loadAllData()
    const b = await tabB.loadAllData()
    await tabA.commitChanges(a, { ...a, captureNotes: [{ ...a.captureNotes[0], id: 'from-a' }, ...a.captureNotes] })
    const merged = await tabB.commitChanges(b, { ...b, captureNotes: [{ ...b.captureNotes[0], id: 'from-b' }, ...b.captureNotes] })
    expect(merged.captureNotes.map((item) => item.id)).toEqual(expect.arrayContaining(['from-a', 'from-b']))
    const stored = await createRepository(createBrowserStorage('homelab')).loadAllData()
    expect(stored.captureNotes.map((item) => item.id)).toEqual(expect.arrayContaining(['from-a', 'from-b']))
  })

  it('keeps both edits when the saves overlap', async () => {
    const tabs = [1, 2, 3].map(() => createRepository(createBrowserStorage('homelab')))
    const loaded = await Promise.all(tabs.map((tab) => tab.loadAllData()))
    await Promise.all(tabs.map((tab, index) => tab.commitChanges(loaded[index], {
      ...loaded[index],
      captureNotes: [{ ...loaded[index].captureNotes[0], id: `tab-${index}` }, ...loaded[index].captureNotes],
    })))
    const stored = await createRepository(createBrowserStorage('homelab')).loadAllData()
    expect(stored.captureNotes.map((item) => item.id)).toEqual(expect.arrayContaining(['tab-0', 'tab-1', 'tab-2']))
  })

  it('keeps both edits when the database fails in one of them', async () => {
    const [tabA, tabB] = [1, 2].map(() => createRepository(createBrowserStorage('homelab')))
    const [a, b] = [await tabA.loadAllData(), await tabB.loadAllData()]
    const note = (data: typeof a, id: string) => ({ ...data, captureNotes: [{ ...a.captureNotes[0], id }, ...data.captureNotes] })
    const savedByB = await tabB.commitChanges(b, note(b, 'from-b'))
    idb.failNextOpens(1)
    const savedByA = await tabA.commitChanges(a, note(a, 'from-a'))
    const stored = await createRepository(createBrowserStorage('homelab')).loadAllData()
    expect(stored.captureNotes.map((item) => item.id)).toEqual(expect.arrayContaining(['from-a', 'from-b']))

    await tabB.commitChanges(savedByB, note(savedByB, 'later-b'))
    const merged = await tabA.commitChanges(savedByA, note(savedByA, 'later-a'))
    expect(merged.captureNotes.map((item) => item.id)).toEqual(expect.arrayContaining(['from-a', 'from-b', 'later-a', 'later-b']))
  })
})
