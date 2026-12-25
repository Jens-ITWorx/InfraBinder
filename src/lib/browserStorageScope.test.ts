import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listAttachmentBlobRecords, saveAttachmentBlobRecord } from './attachmentBlobStore'
import { adoptEarlierStore, planAccountStore } from './browserStorageMigration'
import { accountKey, scopeForIdentity, scopedStorageName } from './browserStorageScope'
import { createDemoSeedData } from './demoSeed'
import { loadImportSnapshots, saveImportSnapshots, updateImportSnapshots } from './importSnapshotStore'
import { createPreImportSnapshot } from './importSnapshots'
import { createRepository } from './repositoryStore'
import { clearRestrictedWorkspace } from './restrictedWorkspace'
import { defaultAppSettings, loadAppSettings, saveAppSettings, SETTINGS_STORAGE_KEY } from './settings'
import { createBrowserStorage, DATA_STORAGE_KEY } from './storage'
import { loadSyncBase, saveSyncBase } from './syncBase'
import { createFakeIndexedDb, createFakeLocalStorage } from './testing/fakeBrowserStorage'

let local: ReturnType<typeof createFakeLocalStorage>
beforeEach(() => {
  local = createFakeLocalStorage()
  vi.stubGlobal('indexedDB', createFakeIndexedDb().factory)
  vi.stubGlobal('localStorage', local.storage)
})
afterEach(() => vi.unstubAllGlobals())

const alice = { provider: 'local', email: 'alice@example.com', canAccessHomelab: false }
const bob = { provider: 'entra', email: 'bob@example.com', canAccessHomelab: false }
const owner = { provider: 'entra', email: 'owner@example.com', canAccessHomelab: true }

function legacyData() {
  const legacy = createDemoSeedData()
  legacy.workspaces[0].name = 'Synthetic private customer'
  legacy.workspaces.push({ ...legacy.workspaces[0], id: 'ws-homelab', name: 'Synthetic restricted workspace' })
  legacy.assets.push({ ...legacy.assets[0], id: 'test-restricted-asset', workspaceId: 'ws-homelab', name: 'Synthetic restricted asset' })
  return legacy
}

describe('one store per account', () => {
  it('separates demos and every signed-in account', () => {
    expect(scopeForIdentity(null)).toBe('demo')
    expect(scopeForIdentity({ ...alice, provider: 'entra-demo', canAccessHomelab: true })).toBe('entra-demo')
    expect(scopeForIdentity(owner)).toBe('homelab')
    expect(scopeForIdentity({ ...owner, provider: 'local' })).toMatch(/^account-/)
    expect(scopeForIdentity(alice)).not.toBe(scopeForIdentity(bob))
    expect(scopeForIdentity({ ...alice, email: ' Alice@Example.com ' })).toBe(scopeForIdentity(alice))
    for (const base of ['infrabinder-local-first', 'infrabinder-attachment-blobs', DATA_STORAGE_KEY, SETTINGS_STORAGE_KEY, 'infrabinder-command-recent-items']) {
      const names = (['demo', 'entra-demo', 'authenticated', 'homelab', scopeForIdentity(alice)] as const).map((scope) => scopedStorageName(base, scope))
      expect(new Set(names).size).toBe(5)
      expect(names[3]).toBe(base)
    }
  })

  it('gives the original store to the first Homelab account only', async () => {
    expect(await planAccountStore(owner)).toEqual({ scope: 'homelab' })
    expect(scopeForIdentity({ ...owner, email: 'second@example.com' })).toMatch(/^account-/)
    expect(scopeForIdentity(owner)).toBe('homelab')
  })

  it('asks before connecting an account to a store that accounts used to share', async () => {
    await createBrowserStorage('authenticated').set(DATA_STORAGE_KEY, createDemoSeedData())
    const plan = await planAccountStore(alice)
    expect(plan.earlier?.source).toBe('authenticated')
    expect(await adoptEarlierStore(alice, 'authenticated')).toBe('authenticated')
    expect(await planAccountStore(alice)).toEqual({ scope: 'authenticated' })
    expect(await planAccountStore(bob)).toEqual({ scope: `account-${accountKey(bob)}` })
  })

  it('does not ask again once an account has its own store', async () => {
    await createBrowserStorage('authenticated').set(DATA_STORAGE_KEY, createDemoSeedData())
    const { scope } = await planAccountStore(alice)
    await createRepository(createBrowserStorage(scope)).loadAllData()
    expect(await planAccountStore(alice)).toEqual({ scope })
  })
})

describe('restricted Homelab records', () => {
  it('copies only permitted workspaces and snapshots out of the original store', async () => {
    const legacy = legacyData()
    await createBrowserStorage('homelab').set(DATA_STORAGE_KEY, legacy)
    // Older releases kept snapshots inside the settings record.
    local.storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...defaultAppSettings, importSnapshots: createPreImportSnapshot([], legacy, 'merge') }))
    for (const scope of ['demo', 'entra-demo'] as const) {
      expect(JSON.stringify(await createRepository(createBrowserStorage(scope)).loadAllData())).not.toContain('Synthetic')
      expect(await loadImportSnapshots(scope)).toHaveLength(0)
    }
    expect((await planAccountStore(alice)).earlier?.source).toBe('homelab')
    const scope = await adoptEarlierStore(alice, 'homelab')
    const copy = await createRepository(createBrowserStorage(scope)).loadAllData()
    expect(copy.workspaces[0].name).toBe('Synthetic private customer')
    expect(JSON.stringify(copy)).not.toContain('Synthetic restricted')
    const [snapshot] = await loadImportSnapshots(scope)
    expect(snapshot.payload.workspaces[0].name).toBe('Synthetic private customer')
    expect(JSON.stringify(snapshot)).not.toContain('Synthetic restricted')
    expect(await createBrowserStorage('homelab').get(DATA_STORAGE_KEY)).toEqual(legacy)
    expect((await planAccountStore(bob)).earlier).toBeUndefined()
  })

  it('leaves nothing of Homelab behind after sign-out and keeps the other workspaces', async () => {
    const legacy = legacyData()
    const file = (id: string, workspaceId: string) => ({ ...legacy.attachments[0], id, workspaceId, linkedObjectType: 'workspace' as const, linkedObjectId: workspaceId, fileName: `${id}.txt`, fileType: 'text/plain', fileSize: 1, description: '', category: 'other' as const })
    legacy.attachments = [file('att-restricted', 'ws-homelab'), file('att-customer', legacy.workspaces[0].id)]
    await createBrowserStorage('homelab').set(DATA_STORAGE_KEY, legacy)
    await saveImportSnapshots(createPreImportSnapshot([], legacy, 'merge'), 'homelab')
    const blobs = createFakeBlobAccess()
    await blobs.save('att-restricted')
    await blobs.save('att-customer')
    await clearRestrictedWorkspace('homelab')
    const data = await createBrowserStorage('homelab').get(DATA_STORAGE_KEY)
    expect(JSON.stringify([data, await loadImportSnapshots('homelab')])).not.toMatch(/Synthetic restricted|att-restricted/)
    expect(JSON.stringify(data)).toContain('Synthetic private customer')
    expect(await blobs.ids()).toEqual(['att-customer'])
  })

  it('also removes the synchronized copy, files of deleted records and recent items', async () => {
    const legacy = legacyData()
    await createBrowserStorage('homelab').set(DATA_STORAGE_KEY, legacy)
    await saveSyncBase('org-1', 'ws-homelab', { version: 2, data: legacy }, createBrowserStorage('homelab'))
    await saveSyncBase('org-1', 'ws-other', { version: 5 }, createBrowserStorage('homelab'))
    local.storage.setItem('infrabinder-command-recent-items', '[{"title":"Synthetic restricted"}]')
    const blobs = createFakeBlobAccess()
    await blobs.save('att-ws-homelab-1766580000000')
    await blobs.save('att-ws-customer-1766580000000')
    await clearRestrictedWorkspace('homelab')
    expect(await loadSyncBase('org-1', 'ws-homelab', '', createBrowserStorage('homelab'))).toEqual({ version: 0 })
    expect(await loadSyncBase('org-1', 'ws-other', '', createBrowserStorage('homelab'))).toEqual({ version: 5 })
    expect(local.storage.getItem('infrabinder-command-recent-items')).toBeNull()
    expect(await blobs.ids()).toEqual(['att-ws-customer-1766580000000'])
  })
})

/** The blob helpers follow the bound document scope, which tests leave at "demo"; map it onto the original store. */
function createFakeBlobAccess() {
  const open = globalThis.indexedDB.open.bind(globalThis.indexedDB)
  vi.stubGlobal('indexedDB', { open: (name: string, version?: number) => open(name.replace(/-demo$/, ''), version) })
  return {
    save: (attachmentId: string) => saveAttachmentBlobRecord({ attachmentId, storageRef: attachmentId, fileName: attachmentId, fileType: 'text/plain', fileSize: 1, dataUrl: 'data:,x', updatedAt: '' }),
    ids: async () => (await listAttachmentBlobRecords()).map((record) => record.attachmentId),
  }
}

it('keeps settings readable when snapshots are large and the browser refuses the write', () => {
  local.failWrites(true)
  expect(saveAppSettings(defaultAppSettings, 'demo')).toBe(false)
  local.failWrites(false)
  expect(saveAppSettings({ ...defaultAppSettings, importSnapshots: createPreImportSnapshot([], createDemoSeedData(), 'merge') }, 'demo')).toBe(true)
  expect(local.storage.getItem(scopedStorageName(SETTINGS_STORAGE_KEY, 'demo'))!.length).toBeLessThan(1000)
  expect(loadAppSettings('demo').importSnapshots).toEqual([])
})

it('moves rollback copies of an older release out of the settings when they are first read', async () => {
  local.storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...defaultAppSettings, importSnapshots: createPreImportSnapshot([], createDemoSeedData(), 'merge') }))
  expect(await loadImportSnapshots('homelab')).toHaveLength(1)
  local.storage.removeItem(SETTINGS_STORAGE_KEY)
  expect(await loadImportSnapshots('homelab')).toHaveLength(1)
})

it('keeps the rollback copies of both tabs', async () => {
  const data = createDemoSeedData()
  await updateImportSnapshots((stored) => createPreImportSnapshot(stored, data, 'merge', '2026-12-01T00:00:00.000Z'), 'homelab')
  await updateImportSnapshots((stored) => createPreImportSnapshot(stored, data, 'csv', '2026-12-02T00:00:00.000Z'), 'homelab')
  expect((await loadImportSnapshots('homelab')).map((item) => item.importMode)).toEqual(['csv', 'merge'])
})
