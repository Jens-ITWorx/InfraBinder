import type { LocalFirstData } from '../types/dataContracts'
import { migrateLegacyAttachmentFiles } from './attachmentBlobStore'
import { scopedStorageName } from './browserStorageScope'
import { createDemoSeedData } from './demoSeed'
import { normalizeInfraData } from './repositoryNormalization'
import { loadAppSettings, saveAppSettings, settingsForScope, SETTINGS_STORAGE_KEY } from './settings'
import { createBrowserStorage, DATA_STORAGE_KEY } from './storage'
import { purgeWorkspaceData } from './workspaceInjection'

let migration: Promise<void> | undefined

/** Called only for a verified regular (non-demo, non-Homelab) session. */
export function prepareAuthenticatedBrowserStorage() {
  migration ??= migrateBrowserProfile().catch((error) => {
    migration = undefined
    throw error
  })
  return migration
}

async function migrateBrowserProfile() {
  const target = createBrowserStorage('authenticated')
  if (await target.get(DATA_STORAGE_KEY)) return
  const legacy = await createBrowserStorage('homelab').get<LocalFirstData>(DATA_STORAGE_KEY)
  const data = legacy ? purgeWorkspaceData(normalizeInfraData(legacy), 'ws-homelab') : createDemoSeedData()
  const oldSettings = loadAppSettings('homelab')
  const settings = settingsForScope(oldSettings, 'authenticated')
  const originalAttachments = [legacy, ...oldSettings.importSnapshots.map((snapshot) => snapshot.payload)]
    .flatMap((payload) => payload?.attachments ?? [])
  const restrictedIds = new Set(originalAttachments.filter((item) => item.workspaceId === 'ws-homelab').map((item) => item.id))
  const permittedIds = new Set(originalAttachments.filter((item) => item.workspaceId !== 'ws-homelab' && !restrictedIds.has(item.id)).map((item) => item.id))
  await migrateLegacyAttachmentFiles(permittedIds)
  if (localStorage.getItem(SETTINGS_STORAGE_KEY) && !localStorage.getItem(scopedStorageName(SETTINGS_STORAGE_KEY, 'authenticated'))) {
    saveAppSettings(settings, 'authenticated')
  }
  // A concurrent tab may already be editing the new copy.
  await target.initialize(DATA_STORAGE_KEY, data)
}
