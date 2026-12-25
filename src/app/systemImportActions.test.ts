import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPreImportSnapshot } from '../lib/importSnapshots'
import { createSeedData } from '../lib/repositorySeed'
import { defaultAppSettings } from '../lib/settings'
import { loadSyncBase, saveSyncBase } from '../lib/syncBase'
import { createFakeIndexedDb, createFakeLocalStorage } from '../lib/testing/fakeBrowserStorage'
import { buildSystemImportActions } from './systemImportActions'

beforeEach(() => {
  vi.stubGlobal('indexedDB', createFakeIndexedDb().factory)
  vi.stubGlobal('localStorage', createFakeLocalStorage().storage)
})
afterEach(() => vi.unstubAllGlobals())

it('asks for a new pull after a rollback, so an upload cannot undo the work of others', async () => {
  const state = createSeedData()
  const importSnapshots = createPreImportSnapshot([], state, 'sync')
  await saveSyncBase('org-1', 'ws-acme', { version: 5, data: state })
  const persistState = vi.fn(async () => true)
  const actions = buildSystemImportActions({
    state,
    appSettings: { ...defaultAppSettings, importSnapshots },
    setTransientStatus: vi.fn(),
    setActiveWorkspaceId: vi.fn(),
    setView: vi.fn(),
    requestConfirm: ({ onConfirm }) => onConfirm(),
    persistImportSnapshots: vi.fn(),
    persistState,
  })
  actions.restoreImportSnapshot(importSnapshots[0].id)

  await vi.waitFor(() => expect(persistState).toHaveBeenCalled())
  expect(await loadSyncBase('org-1', 'ws-acme', '')).toEqual({ version: 0 })
})
