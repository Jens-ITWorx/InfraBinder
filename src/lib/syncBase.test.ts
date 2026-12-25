import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryStorage } from './storage'
import { forgetSyncBases, loadSyncBase, saveSyncBase } from './syncBase'
import { createFakeLocalStorage } from './testing/fakeBrowserStorage'

const email = 'a@example.com'
let local: ReturnType<typeof createFakeLocalStorage>
beforeEach(() => {
  local = createFakeLocalStorage()
  vi.stubGlobal('localStorage', local.storage)
  // Earlier releases remembered only the version number.
  local.storage.setItem('infrabinder:sync-base:a%40example.com:ws-1', '2')
})
afterEach(() => vi.unstubAllGlobals())

it('remembers the common copy per organization and starts from the version an older release stored', async () => {
  const storage = createMemoryStorage()
  expect(await loadSyncBase('org-1', 'ws-1', email, storage)).toEqual({ version: 2 })
  await saveSyncBase('org-1', 'ws-1', { version: 4, data: { assets: [] } }, storage)
  await saveSyncBase('org-2', 'ws-1', { version: 7 }, storage)

  expect(await loadSyncBase('org-1', 'ws-1', email, storage)).toEqual({ version: 4, data: { assets: [] } })
  expect(await loadSyncBase('org-2', 'ws-1', email, storage)).toEqual({ version: 7 })
  expect(await loadSyncBase('org-3', 'ws-1', email, storage)).toEqual({ version: 0 })
})

it('forgets a workspace in every organization, the version of an older release included', async () => {
  const storage = createMemoryStorage()
  for (const workspace of ['ws-1', 'ws-2']) await saveSyncBase('org-1', workspace, { version: 3 }, storage)
  await forgetSyncBases(['ws-1'], storage)
  expect(await loadSyncBase('org-1', 'ws-1', email, storage)).toEqual({ version: 0 })
  expect(await loadSyncBase('org-1', 'ws-2', email, storage)).toEqual({ version: 3 })
})
