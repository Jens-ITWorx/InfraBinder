import type { LocalFirstData } from '../types/dataContracts'
import type { ImportRollbackSnapshot } from './importSnapshots'
import { currentBrowserStorageScope, scopedStorageName, type BrowserStorageScope } from './browserStorageScope'
import { purgeWorkspaceData } from './workspaceInjection'
import { normalizeInfraData } from './repositoryNormalization'

export type ReviewDefaultKey = 'assets' | 'services' | 'procedures' | 'sitesLocations' | 'knownIssues' | 'vendors' | 'licenses' | 'contracts' | 'networkObjects'

export type StorageModeLabel = 'IndexedDB' | 'localStorage fallback' | 'memory'

export type AppSettings = {
  dataVersion: 2
  lastSavedAt?: string
  lastBackupAt?: string
  backupReminderDays: number
  lastQaEvidenceAt?: string
  importSnapshots: ImportRollbackSnapshot[]
  reviewDefaults: Record<ReviewDefaultKey, number>
}

export type AppSettingsInput = Partial<Omit<AppSettings, 'reviewDefaults'>> & {
  reviewDefaults?: Partial<Record<ReviewDefaultKey, number>>
}

export const SETTINGS_STORAGE_KEY = 'infrabinder-settings-v1'

export const defaultReviewDefaults: Record<ReviewDefaultKey, number> = {
  assets: 90,
  services: 90,
  procedures: 90,
  sitesLocations: 180,
  knownIssues: 60,
  vendors: 180,
  licenses: 90,
  contracts: 90,
  networkObjects: 90,
}

export const defaultAppSettings: AppSettings = {
  dataVersion: 2,
  backupReminderDays: 14,
  importSnapshots: [],
  reviewDefaults: defaultReviewDefaults,
}

export function normalizeAppSettings(input: AppSettingsInput = {}): AppSettings {
  return {
    dataVersion: 2,
    lastSavedAt: input.lastSavedAt,
    lastBackupAt: input.lastBackupAt,
    backupReminderDays: Math.max(1, Math.round(Number(input.backupReminderDays ?? defaultAppSettings.backupReminderDays))),
    lastQaEvidenceAt: input.lastQaEvidenceAt,
    importSnapshots: Array.isArray((input as AppSettingsInput & { importSnapshots?: ImportRollbackSnapshot[] }).importSnapshots)
      ? (input as AppSettingsInput & { importSnapshots?: ImportRollbackSnapshot[] }).importSnapshots?.slice(0, 3) ?? []
      : [],
    reviewDefaults: {
      ...defaultReviewDefaults,
      ...(input.reviewDefaults ?? {}),
    },
  }
}

export function updateReviewDefault(settings: AppSettings, key: ReviewDefaultKey, days: number): AppSettings {
  return normalizeAppSettings({
    ...settings,
    reviewDefaults: {
      ...settings.reviewDefaults,
      [key]: Math.max(1, Math.round(days)),
    },
  })
}

export function loadAppSettings(scope = currentBrowserStorageScope()): AppSettings {
  if (typeof localStorage === 'undefined') return defaultAppSettings
  try {
    const stored = localStorage.getItem(scopedStorageName(SETTINGS_STORAGE_KEY, scope))
    return normalizeAppSettings({ ...(stored ? JSON.parse(stored) as Partial<AppSettings> : {}), importSnapshots: [] })
  } catch {
    return defaultAppSettings
  }
}

/** Leaves restricted Homelab records out of snapshots that move to another account. */
export function snapshotsForScope(snapshots: ImportRollbackSnapshot[], scope: BrowserStorageScope): ImportRollbackSnapshot[] {
  if (scope === 'homelab') return snapshots
  return snapshots.map((snapshot) => {
    const payload = purgeWorkspaceData(normalizeInfraData(snapshot.payload), 'ws-homelab')
    return { ...snapshot, payload, workspaceCount: payload.workspaces.length, objectCount: countStoredObjects(payload) }
  })
}

/** Snapshots are stored apart, see importSnapshotStore. Returns whether the browser accepted the write. */
export function saveAppSettings(settings: AppSettings, scope = currentBrowserStorageScope()) {
  if (typeof localStorage === 'undefined') return false
  try {
    const { importSnapshots: _importSnapshots, ...stored } = normalizeAppSettings(settings)
    localStorage.setItem(scopedStorageName(SETTINGS_STORAGE_KEY, scope), JSON.stringify(stored))
    return true
  } catch {
    return false
  }
}

export function detectStorageMode(): StorageModeLabel {
  if (typeof indexedDB !== 'undefined') return 'IndexedDB'
  if (typeof localStorage !== 'undefined') return 'localStorage fallback'
  return 'memory'
}

export function buildStorageStatus(data: LocalFirstData, settings: AppSettings, storageMode: StorageModeLabel) {
  return {
    storageMode,
    dataVersion: settings.dataVersion,
    workspacesCount: data.workspaces.filter((workspace) => !workspace.archivedAt).length,
    totalObjects: countStoredObjects(data),
    lastSavedAt: settings.lastSavedAt,
    lastBackupAt: settings.lastBackupAt,
  }
}

export function countStoredObjects(data: LocalFirstData) {
  return data.workspaces.length
    + data.sites.length
    + data.locations.length
    + data.users.length
    + data.assets.length
    + data.services.length
    + data.procedures.length
    + data.procedureRuns.length
    + data.commandSnippets.length
    + data.knownIssues.length
    + data.vendors.length
    + data.licenses.length
    + data.contracts.length
    + data.networkObjects.length
    + data.captureNotes.length
    + data.attachments.length
    + data.documents.length
    + data.documentVersions.length
    + data.packExports.length
    + data.tags.length
    + data.savedViews.length
    + data.templates.length
}
