import { afterEach, expect, it, vi } from 'vitest'
import { prepareAuthenticatedBrowserStorage } from './browserStorageMigration'
import { scopeForIdentity, scopedStorageName } from './browserStorageScope'
import { createDemoSeedData } from './demoSeed'
import { createPreImportSnapshot } from './importSnapshots'
import { createRepository } from './repositoryStore'
import { defaultAppSettings, loadAppSettings, saveAppSettings, SETTINGS_STORAGE_KEY } from './settings'
import { createBrowserStorage, DATA_STORAGE_KEY } from './storage'

afterEach(() => vi.unstubAllGlobals())

it('separates public and simulated demos and requires real Entra entitlement for the original profile', () => {
  expect(scopeForIdentity(null)).toBe('demo')
  expect(scopeForIdentity({ provider: 'entra-demo', canAccessHomelab: true })).toBe('entra-demo')
  expect(scopeForIdentity({ provider: 'local', canAccessHomelab: true })).toBe('authenticated')
  expect(scopeForIdentity({ provider: 'entra', canAccessHomelab: true })).toBe('homelab')
  for (const base of ['infrabinder-local-first', 'infrabinder-attachment-blobs', DATA_STORAGE_KEY, SETTINGS_STORAGE_KEY, 'infrabinder-command-recent-items']) {
    const names = (['demo', 'entra-demo', 'authenticated', 'homelab'] as const).map((scope) => scopedStorageName(base, scope))
    expect(new Set(names).size).toBe(4)
    expect(names[3]).toBe(base)
  }
})

it('preserves the legacy store and migrates only permitted workspaces and rollback content into the authenticated fallback', async () => {
  const entries = new Map<string, string>()
  vi.stubGlobal('indexedDB', undefined)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  })
  const legacy = createDemoSeedData()
  legacy.workspaces[0].name = 'Synthetic private customer'
  legacy.workspaces.push({ ...legacy.workspaces[0], id: 'ws-homelab', name: 'Synthetic restricted workspace' })
  legacy.assets.push({ ...legacy.assets[0], id: 'test-restricted-asset', workspaceId: 'ws-homelab', name: 'Synthetic restricted asset' })
  await createBrowserStorage('homelab').set(DATA_STORAGE_KEY, legacy)
  saveAppSettings({ ...defaultAppSettings, importSnapshots: createPreImportSnapshot([], legacy, 'merge') }, 'homelab')
  for (const scope of ['demo', 'entra-demo'] as const) {
    const demo = await createRepository(createBrowserStorage(scope)).loadAllData()
    expect(JSON.stringify(demo)).not.toContain('Synthetic private')
    expect(JSON.stringify(demo)).not.toContain('Synthetic restricted')
    expect(loadAppSettings(scope).importSnapshots).toHaveLength(0)
  }
  await prepareAuthenticatedBrowserStorage()
  const copy = await createRepository(createBrowserStorage('authenticated')).loadAllData()
  expect(copy.workspaces[0].name).toBe('Synthetic private customer')
  expect(JSON.stringify(copy)).not.toContain('Synthetic restricted')
  const [snapshot] = loadAppSettings('authenticated').importSnapshots
  expect(snapshot.payload.workspaces[0].name).toBe('Synthetic private customer')
  expect(JSON.stringify(snapshot)).not.toContain('Synthetic restricted')
  expect(await createBrowserStorage('homelab').get(DATA_STORAGE_KEY)).toEqual(legacy)
  expect(loadAppSettings('homelab').importSnapshots[0].payload.workspaces).toHaveLength(legacy.workspaces.length)
})
