import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { normalizeAppSettings } from './settings'
import {
  buildDataSafetyReportMarkdown,
  buildDataSafetyStatus,
  countDataSafetyObjects,
} from './dataSafety'

describe('data safety', () => {
  it('marks backup health critical when no all-data export is recorded', () => {
    const data = createSeedData()
    const status = buildDataSafetyStatus(data, normalizeAppSettings(), '2026-06-27T00:00:00.000Z')

    expect(status.backup.status).toBe('critical')
    expect(status.backup.label).toBe('Critical')
    expect(status.backup.message).toContain('No all-data export')
  })

  it('marks backup health warning after fourteen days', () => {
    const data = createSeedData()
    const status = buildDataSafetyStatus(
      data,
      normalizeAppSettings({ lastBackupAt: '2026-06-01T00:00:00.000Z' }),
      '2026-06-27T00:00:00.000Z',
    )

    expect(status.backup.status).toBe('warning')
    expect(status.backup.daysSinceBackup).toBe(26)
  })

  it('marks backup health critical when many changes happened after backup', () => {
    const data = {
      ...createSeedData(),
      auditEvents: Array.from({ length: 26 }, (_, index) => ({
        id: `audit-${index}`,
        workspaceId: 'ws-acme',
        entityType: 'Asset',
        entityId: `asset-${index}`,
        action: 'update' as const,
        timestamp: '2026-06-25T00:00:00.000Z',
        actor: 'local user',
        summary: `Asset ${index} updated`,
      })),
    }

    const status = buildDataSafetyStatus(
      data,
      normalizeAppSettings({ lastBackupAt: '2026-06-20T00:00:00.000Z' }),
      '2026-06-27T00:00:00.000Z',
    )

    expect(status.backup.status).toBe('critical')
    expect(status.backup.changesSinceBackup).toBe(26)
  })

  it('counts core local-first object groups', () => {
    const counts = countDataSafetyObjects({
      ...createSeedData(),
      auditEvents: [{
        id: 'audit-export',
        workspaceId: 'ws-acme',
        entityType: 'Workspace',
        entityId: 'ws-acme',
        action: 'export',
        timestamp: '2026-06-25T00:00:00.000Z',
        actor: 'local user',
        summary: 'All-data export generated',
      }],
    })

    expect(counts.workspaces).toBeGreaterThan(0)
    expect(counts.assets).toBeGreaterThan(0)
    expect(counts.vendorsContractsLicenses).toBeGreaterThan(0)
    expect(counts.tagsTemplates).toBeGreaterThan(0)
    expect(counts.auditEvents).toBeGreaterThan(0)
  })

  it('builds a markdown data safety report', () => {
    const data = createSeedData()
    const report = buildDataSafetyReportMarkdown(
      data,
      normalizeAppSettings({ lastBackupAt: '2026-06-25T00:00:00.000Z' }),
      { usage: 1_024, quota: 10_240 },
      '2026-06-27T00:00:00.000Z',
    )

    expect(report).toContain('# InfraBinder Data Safety Report')
    expect(report).toContain('Backup status: OK')
    expect(report).toContain('Storage estimate: 1 KB used of 10 KB')
    expect(report).toContain('No backend, accounts or server-side backup is included.')
  })
})
