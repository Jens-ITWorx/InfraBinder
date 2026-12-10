import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { normalizeAppSettings } from './settings'
import {
  buildBackupReminder,
  buildPlatformHealthSummary,
  buildQaEvidenceMarkdown,
} from './platformReadiness'

describe('platform readiness', () => {
  it('marks backup reminder due when no backup is recorded', () => {
    const reminder = buildBackupReminder(normalizeAppSettings(), '2026-07-04T10:00:00.000Z')

    expect(reminder.status).toBe('due')
    expect(reminder.message).toContain('No backup')
  })

  it('calculates the next backup reminder date from local settings', () => {
    const reminder = buildBackupReminder(
      normalizeAppSettings({ lastBackupAt: '2026-07-01T10:00:00.000Z', backupReminderDays: 7 }),
      '2026-07-04T10:00:00.000Z',
    )

    expect(reminder.status).toBe('scheduled')
    expect(reminder.nextBackupDueAt).toBe('2026-07-08T10:00:00.000Z')
  })

  it('summarizes platform health from storage, backups and object counts', () => {
    const data = {
      ...createSeedData(),
      auditEvents: [{
        id: 'audit-export',
        workspaceId: 'ws-acme',
        entityType: 'Workspace',
        entityId: 'ws-acme',
        action: 'export' as const,
        timestamp: '2026-07-03T10:00:00.000Z',
        actor: 'local user',
        summary: 'All-data export generated',
      }],
    }
    const summary = buildPlatformHealthSummary(
      data,
      normalizeAppSettings({ lastBackupAt: '2026-07-03T10:00:00.000Z' }),
      '2026-07-04T10:00:00.000Z',
      { usage: 1024, quota: 10_240 },
    )

    expect(summary.overallStatus).toBe('ok')
    expect(summary.items.map((item) => item.id)).toEqual([
      'backup',
      'storage',
      'workspace-isolation',
      'exports',
      'attachments',
      'qa-coverage',
    ])
  })

  it('builds a QA evidence Markdown report without claiming server-side features', () => {
    const report = buildQaEvidenceMarkdown(
      createSeedData(),
      normalizeAppSettings({ lastBackupAt: '2026-07-03T10:00:00.000Z' }),
      '2026-07-04T10:00:00.000Z',
      { usage: 1024, quota: 10_240 },
    )

    expect(report).toContain('# InfraBinder QA Evidence')
    expect(report).toContain('npm run verify')
    expect(report).toContain('Workspace isolation')
    expect(report).toContain('No backend, authentication, accounts, live API connectors or provider-backed AI are included.')
  })
})
