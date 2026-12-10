import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  buildProcedureReviewPolicyMarkdown,
  buildProcedureReviewQueue,
  procedureReviewPolicyFor,
  summarizeProcedureReviewPolicies,
} from './procedurePolicies'

const now = '2026-06-28T08:00:00.000Z'

describe('procedure review policies', () => {
  it('resolves review intervals from procedure category and critical language', () => {
    const data = createSeedData()
    const backupCheck = data.procedures.find((procedure) => procedure.id === 'proc-acme-backup-chk')!
    const vpnDiagnosis = data.procedures.find((procedure) => procedure.id === 'proc-acme-vpn-diag')!

    expect(procedureReviewPolicyFor(backupCheck)).toMatchObject({
      label: 'Critical operations',
      intervalDays: 30,
    })
    expect(procedureReviewPolicyFor(vpnDiagnosis)).toMatchObject({
      label: 'Network runbooks',
      intervalDays: 60,
    })
  })

  it('builds a workspace-scoped review queue from effective policy due dates', () => {
    const data = createSeedData({
      procedures: createSeedData().procedures.map((procedure) => {
        if (procedure.id === 'proc-acme-backup-chk') {
          return {
            ...procedure,
            lastReviewedAt: '2026-05-01T08:00:00.000Z',
            nextReviewAt: '2026-08-01T08:00:00.000Z',
            updatedAt: '2026-04-25T08:00:00.000Z',
          }
        }
        if (procedure.id === 'proc-acme-vpn-diag') {
          return {
            ...procedure,
            lastReviewedAt: '2026-06-01T08:00:00.000Z',
            nextReviewAt: '2026-08-30T08:00:00.000Z',
            updatedAt: '2026-05-25T08:00:00.000Z',
          }
        }
        if (procedure.workspaceId === 'ws-nova') {
          return {
            ...procedure,
            lastReviewedAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2025-12-20T00:00:00.000Z',
          }
        }
        return procedure
      }),
    })

    const queue = buildProcedureReviewQueue(data, 'ws-acme', now)

    expect(queue.map((item) => item.procedureId)).toContain('proc-acme-backup-chk')
    expect(queue.find((item) => item.procedureId === 'proc-acme-backup-chk')).toMatchObject({
      category: 'overdue',
      policyLabel: 'Critical operations',
      effectiveIntervalDays: 30,
      effectiveNextReviewAt: '2026-05-31T08:00:00.000Z',
    })
    expect(queue.some((item) => item.procedureId.startsWith('proc-nova'))).toBe(false)
    expect(queue.find((item) => item.procedureId === 'proc-acme-vpn-diag')?.category).toBe('current')
  })

  it('summarizes policy coverage without archived procedures', () => {
    const data = createSeedData({
      procedures: createSeedData().procedures.map((procedure) => procedure.id === 'proc-acme-prn-reset'
        ? { ...procedure, archivedAt: now }
        : procedure),
    })

    const summary = summarizeProcedureReviewPolicies(data, 'ws-acme', now)

    expect(summary.totalProcedures).toBe(3)
    expect(summary.byPolicy.find((item) => item.policyLabel === 'Critical operations')?.count).toBe(1)
    expect(summary.byPolicy.find((item) => item.policyLabel === 'Network runbooks')?.count).toBe(2)
  })

  it('renders a pack-ready Markdown report for procedure review state', () => {
    const data = createSeedData()
    const markdown = buildProcedureReviewPolicyMarkdown(data, 'ws-acme', now)

    expect(markdown).toContain('## Procedure Review Policies')
    expect(markdown).toContain('Critical operations')
    expect(markdown).toContain('Backup Status Check')
    expect(markdown).toContain('Policy queue')
    expect(markdown).not.toContain('Nova Accountancy')
  })
})
