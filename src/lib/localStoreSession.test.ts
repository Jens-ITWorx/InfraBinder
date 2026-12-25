import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LocalFirstData } from '../types/dataContracts'
import { createLocalStoreSession } from './localStoreSession'
import { createRepository } from './repositoryStore'
import { createBrowserStorage, createMemoryStorage } from './storage'
import { purgeWorkspaceData } from './workspaceInjection'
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

const addNote = (data: LocalFirstData, id: string): LocalFirstData =>
  ({ ...data, captureNotes: [{ ...data.captureNotes[0], id, rawText: id }, ...data.captureNotes] })
const noteIds = (data: LocalFirstData) => data.captureNotes.map((item) => item.id)

async function openTab() {
  const seen: LocalFirstData[] = []
  const session = createLocalStoreSession(createRepository(createBrowserStorage('homelab')), (data) => seen.push(data))
  await session.load()
  return { session, seen }
}

describe('local store session', () => {
  it('keeps an edit made while a slower action was still working from older data', async () => {
    const { session } = await openTab()
    const before = session.current()
    const quick = session.change(before, addNote(before, 'typed meanwhile'))
    const slow = session.change(before, addNote(before, 'attachment finished'))
    await Promise.all([quick, slow])
    expect(noteIds(session.current())).toEqual(expect.arrayContaining(['typed meanwhile', 'attachment finished']))
    const reopened = await openTab()
    expect(noteIds(reopened.session.current())).toEqual(expect.arrayContaining(['typed meanwhile', 'attachment finished']))
  })

  it('shows changes from another tab after a refresh and keeps its own', async () => {
    const a = await openTab()
    const b = await openTab()
    await a.session.change(a.session.current(), addNote(a.session.current(), 'from-a'))
    await b.session.load()
    expect(noteIds(b.session.current())).toContain('from-a')
    await b.session.change(b.session.current(), addNote(b.session.current(), 'from-b'))
    await a.session.load()
    expect(noteIds(a.session.current())).toEqual(expect.arrayContaining(['from-a', 'from-b']))
  })

  it('does not bring back a record that another tab deleted', async () => {
    const a = await openTab()
    const b = await openTab()
    const removed = a.session.current().captureNotes[0].id
    await a.session.change(a.session.current(), { ...a.session.current(), captureNotes: a.session.current().captureNotes.slice(1) })
    await b.session.change(b.session.current(), addNote(b.session.current(), 'from-b'))
    expect(noteIds(b.session.current())).not.toContain(removed)
  })

  it('keeps unsaved work after a failed save and writes it on retry', async () => {
    const { session } = await openTab()
    idb.failNextPuts(1)
    local.failWrites(true)
    await expect(session.change(session.current(), addNote(session.current(), 'unsaved'))).rejects.toThrow()
    expect(session.hasUnsavedChanges()).toBe(true)
    expect(noteIds(session.current())).toContain('unsaved')
    local.failWrites(false)
    await session.retry()
    expect(session.hasUnsavedChanges()).toBe(false)
    expect(noteIds((await openTab()).session.current())).toContain('unsaved')
  })

  it('keeps unsaved work when the data is loaded again', async () => {
    const { session } = await openTab()
    idb.failNextPuts(1)
    local.failWrites(true)
    await session.change(session.current(), addNote(session.current(), 'unsaved')).catch(() => undefined)
    local.failWrites(false)
    await session.load()
    expect(noteIds(session.current())).toContain('unsaved')
    expect(session.hasUnsavedChanges()).toBe(true)
  })

  it('keeps records that the caller was not shown', async () => {
    const { session } = await openTab()
    const hidden = session.current().workspaces[0].id
    const shown = purgeWorkspaceData(session.current(), hidden)
    await session.change(shown, { ...shown, workspaces: shown.workspaces.map((item, index) => index ? item : { ...item, name: 'Renamed' }) })
    expect(session.current().workspaces.map((item) => item.id)).toContain(hidden)
    expect(session.current().workspaces.map((item) => item.name)).toContain('Renamed')
  })
})

describe('gateway-served workspace', () => {
  const served = (data: LocalFirstData, name: string): Partial<LocalFirstData> => ({
    workspaces: [{ ...data.workspaces[0], id: 'ws-homelab', name: 'Homelab' }],
    services: [
      { ...data.services[0], id: 'srv-dns', workspaceId: 'ws-homelab', name, assetIds: [], procedureIds: [], knownIssueIds: [] },
      { ...data.services[0], id: 'srv-old', workspaceId: 'ws-homelab', name: 'Old', assetIds: [], procedureIds: [], knownIssueIds: [] },
    ],
  })

  it('keeps local edits while taking over what the gateway changed', async () => {
    const storage = createMemoryStorage()
    const session = createLocalStoreSession(createRepository(storage), () => undefined)
    await session.load()
    await session.applyServedWorkspace('ws-homelab', served(session.current(), 'DNS'))
    const current = session.current()
    await session.change(current, {
      ...addNote(current, 'my-homelab-note'),
      services: current.services.map((item) => item.id === 'srv-dns' ? { ...item, notes: 'my note' } : item),
    })
    const update = served(session.current(), 'DNS (new resolver)')
    update.services = update.services!.filter((item) => item.id !== 'srv-old')
    const reopened = createLocalStoreSession(createRepository(storage), () => undefined)
    await reopened.load()
    expect(await reopened.localWorkspaceEdits('ws-homelab')).toBe(1)
    await reopened.applyServedWorkspace('ws-homelab', update)
    const services = reopened.current().services.filter((item) => item.workspaceId === 'ws-homelab')
    expect(services).toHaveLength(1)
    expect(services[0]).toMatchObject({ name: 'DNS (new resolver)', notes: 'my note' })
    expect(noteIds(reopened.current())).toContain('my-homelab-note')
  })

  it('returns after the local data was replaced, and is then no local edit', async () => {
    const session = createLocalStoreSession(createRepository(createMemoryStorage()), () => undefined)
    await session.load()
    const sample = session.current()
    await session.applyServedWorkspace('ws-homelab', served(sample, 'DNS'))
    await session.change(session.current(), sample)
    expect(await session.localWorkspaceEdits('ws-homelab')).toBe(0)
    await session.applyServedWorkspace('ws-homelab', served(sample, 'DNS'))
    expect(session.current().services.filter((item) => item.workspaceId === 'ws-homelab')).toHaveLength(2)
    expect(session.current().workspaces.map((item) => item.id)).toContain('ws-homelab')
  })
})
