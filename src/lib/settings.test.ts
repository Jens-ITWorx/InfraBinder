import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { buildStorageStatus, normalizeAppSettings, updateReviewDefault } from './settings'

describe('product settings', () => {
  it('normalizes review defaults and data management metadata', () => {
    const settings = normalizeAppSettings({
      reviewDefaults: { assets: 30 },
      lastBackupAt: '2026-06-25T10:00:00.000Z',
      backupReminderDays: 21,
    })

    expect(settings.dataVersion).toBe(2)
    expect(settings.reviewDefaults.assets).toBe(30)
    expect(settings.reviewDefaults.services).toBe(90)
    expect(settings.lastBackupAt).toBe('2026-06-25T10:00:00.000Z')
    expect(settings.backupReminderDays).toBe(21)
    expect(settings.importSnapshots).toEqual([])
  })

  it('updates one review default without dropping other object defaults', () => {
    const settings = updateReviewDefault(normalizeAppSettings(), 'procedures', 45)

    expect(settings.reviewDefaults.procedures).toBe(45)
    expect(settings.reviewDefaults.assets).toBe(90)
  })

  it('builds storage status from local data and settings', () => {
    const data = createSeedData()
    const status = buildStorageStatus(data, normalizeAppSettings({ lastSavedAt: '2026-06-25T11:00:00.000Z' }), 'IndexedDB')

    expect(status.storageMode).toBe('IndexedDB')
    expect(status.dataVersion).toBe(2)
    expect(status.workspacesCount).toBe(data.workspaces.length)
    expect(status.totalObjects).toBeGreaterThan(data.workspaces.length)
    expect(status.lastSavedAt).toBe('2026-06-25T11:00:00.000Z')
  })
})
