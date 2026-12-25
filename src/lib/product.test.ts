import { describe, expect, it } from 'vitest'
import type { Asset } from '../types'
import { createSeedData } from './repositorySeed'
import { normalizeAppSettings } from './settings'
import {
  advancedSearchWorkspace,
  buildBackupHealth,
  buildDashboardCockpit,
  bulkArchiveItems,
  bulkMarkReviewedItems,
  listArchivedItems,
  restoreArchivedItem,
} from './product'

describe('product consolidation helpers', () => {
  it('derives dashboard cockpit counts from real workspace data', () => {
    const data = createSeedData({
      captureNotes: [
        {
          ...createSeedData().captureNotes.find((note) => note.id === 'cap-note-1')!,
          id: 'cap-triaged-dashboard',
          status: 'triaged',
        },
        {
          ...createSeedData().captureNotes.find((note) => note.id === 'cap-note-1')!,
          id: 'cap-ready-dashboard',
          status: 'ready_to_convert',
        },
      ],
      services: [
        {
          ...createSeedData().services.find((service) => service.id === 'srv-acme-print')!,
          criticality: 'critical',
          missingFields: ['Recovery procedure'],
        },
      ],
      auditEvents: [
        {
          id: 'audit-export',
          workspaceId: 'ws-acme',
          entityType: 'Workspace',
          entityId: 'ws-acme',
          action: 'export',
          timestamp: '2026-06-25T09:00:00.000Z',
          actor: 'local user',
          summary: 'Workspace export generated',
        },
      ],
    })

    const cockpit = buildDashboardCockpit(data, 'ws-acme', '2026-06-26T10:00:00.000Z')

    expect(cockpit.openCaptureNotes).toBeGreaterThan(0)
    expect(cockpit.openCaptureNotes).toBe(2)
    expect(cockpit.networkDocumentationGaps).toBeGreaterThan(0)
    expect(cockpit.criticalMissingInfo).toBeGreaterThan(0)
    expect(cockpit.recentExports[0].summary).toBe('Workspace export generated')
    expect(cockpit.needsAttention).toBeGreaterThanOrEqual(cockpit.criticalMissingInfo)
  })

  it('filters advanced search by type, review state, missing info and archived state', () => {
    const data = createSeedData({
      assets: [
        {
          ...createSeedData().assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
          id: 'ast-acme-archived',
          name: 'Archived QA Firewall',
          assetTag: 'ARCH-FW-01',
          archivedAt: '2026-06-26T09:00:00.000Z',
        } as Asset,
      ],
    })

    const activeNetwork = advancedSearchWorkspace(data, 'ws-acme', 'VLAN 40', { objectTypes: ['Network'] })
    expect(activeNetwork.every((result) => result.type === 'Network')).toBe(true)
    expect(activeNetwork.some((result) => result.context.includes('VLAN 40'))).toBe(true)

    const missing = advancedSearchWorkspace(data, 'ws-acme', 'LP-MAG-02', { missingInfoOnly: true })
    expect(missing.every((result) => result.hasMissingInfo)).toBe(true)

    const archived = advancedSearchWorkspace(data, 'ws-acme', 'Archived QA Firewall', { archived: 'only' })
    expect(archived).toHaveLength(1)
    expect(archived[0].archived).toBe(true)

    const nova = advancedSearchWorkspace(data, 'ws-nova', 'Archived QA Firewall', { archived: 'with' })
    expect(nova).toHaveLength(0)
  })

  it('lists, restores and bulk archives workspace-scoped objects', () => {
    const seed = createSeedData()
    const archivedData = bulkArchiveItems(seed, 'assets', ['ast-acme-lpmag02'], '2026-06-26T10:00:00.000Z')

    const archived = listArchivedItems(archivedData, 'ws-acme', 'Asset')
    expect(archived.map((item) => item.id)).toContain('ast-acme-lpmag02')

    const restored = restoreArchivedItem(archivedData, 'assets', 'ast-acme-lpmag02', '2026-06-26T11:00:00.000Z')
    expect(restored.assets.find((asset) => asset.id === 'ast-acme-lpmag02')?.archivedAt).toBeUndefined()
    expect(listArchivedItems(restored, 'ws-acme', 'Asset').map((item) => item.id)).not.toContain('ast-acme-lpmag02')
  })

  it('bulk marks selected reviewable items as reviewed', () => {
    const data = createSeedData()
    const reviewed = bulkMarkReviewedItems(data, 'networkObjects', ['net-acme-vlan40'], '2026-06-26T12:00:00.000Z', 45)
    const item = reviewed.networkObjects.find((networkObject) => networkObject.id === 'net-acme-vlan40')!

    expect(item.reviewStatus).toBe('current')
    expect(item.lastReviewedAt).toBe('2026-06-26T12:00:00.000Z')
    expect(item.reviewIntervalDays).toBe(45)
  })

  it('keeps the interval of each record in a bulk review', () => {
    const data = createSeedData()
    const [first, second] = data.assets
    const yearly = { ...data, assets: data.assets.map((item) => item.id === first.id ? { ...item, reviewIntervalDays: 365 } : { ...item, reviewIntervalDays: undefined }) }
    const reviewed = bulkMarkReviewedItems(yearly, 'assets', [first.id, second.id], '2026-06-26T12:00:00.000Z')

    expect(reviewed.assets.find((item) => item.id === first.id)!.reviewIntervalDays).toBe(365)
    expect(reviewed.assets.find((item) => item.id === second.id)!.reviewIntervalDays).toBe(90)
  })

  it('summarizes backup health from settings metadata', () => {
    expect(buildBackupHealth(normalizeAppSettings(), '2026-06-26T00:00:00.000Z').status).toBe('no_backup')
    expect(buildBackupHealth(normalizeAppSettings({ lastBackupAt: '2026-04-01T00:00:00.000Z' }), '2026-06-26T00:00:00.000Z').status).toBe('overdue')
    expect(buildBackupHealth(normalizeAppSettings({ lastBackupAt: '2026-06-20T00:00:00.000Z' }), '2026-06-26T00:00:00.000Z').status).toBe('current')
  })
})
