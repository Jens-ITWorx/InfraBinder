import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  buildProcedureRunMarkdown,
  completeProcedureRun,
  filterProcedureRunsForWorkspace,
  startProcedureRun,
  updateProcedureRunStep,
} from './procedureRuns'

describe('procedure runs', () => {
  it('starts a workspace-scoped run from structured procedure steps', () => {
    const data = createSeedData()
    const procedure = data.procedures.find((item) => item.workspaceId === 'ws-acme' && item.steps.length > 1)!

    const run = startProcedureRun(data, procedure.id, '2026-06-28T08:00:00.000Z')

    expect(run.workspaceId).toBe('ws-acme')
    expect(run.procedureId).toBe(procedure.id)
    expect(run.procedureTitle).toBe(procedure.title)
    expect(run.status).toBe('in_progress')
    expect(run.steps.length).toBeGreaterThan(1)
    expect(run.steps.every((step) => step.status === 'pending')).toBe(true)
    expect(run.steps[0].type).toBe('instruction')
  })

  it('updates step status and rejects secret-like run notes', () => {
    const data = createSeedData()
    const run = startProcedureRun(data, data.procedures[0].id, '2026-06-28T08:00:00.000Z')
    const stepId = run.steps[0].stepId

    const updated = updateProcedureRunStep(run, stepId, {
      status: 'done',
      notes: 'Queue is clear after retry.',
    }, '2026-06-28T08:05:00.000Z')

    expect(updated.steps[0].status).toBe('done')
    expect(updated.steps[0].completedAt).toBe('2026-06-28T08:05:00.000Z')
    expect(updated.steps[0].notes).toBe('Queue is clear after retry.')
    expect(() => updateProcedureRunStep(run, stepId, { notes: 'temporary password: Winter2026!' })).toThrow(/Remove password/)
    expect(updateProcedureRunStep(run, stepId, { notes: 'Password reset sent by mail' }).steps[0].notes).toBe('Password reset sent by mail')
  })

  it('completes a run with verification notes and exports a useful Markdown run report', () => {
    const data = createSeedData()
    const run = startProcedureRun(data, data.procedures[0].id, '2026-06-28T08:00:00.000Z')
    const withDoneStep = run.steps.reduce((current, step) => updateProcedureRunStep(current, step.stepId, { status: 'done', notes: 'Completed safely.' }, '2026-06-28T08:05:00.000Z'), run)

    const completed = completeProcedureRun(withDoneStep, 'Verification passed with a test print.', '2026-06-28T08:10:00.000Z')
    const markdown = buildProcedureRunMarkdown(data, completed)

    expect(completed.status).toBe('completed')
    expect(completed.completedAt).toBe('2026-06-28T08:10:00.000Z')
    expect(completed.verificationNotes).toBe('Verification passed with a test print.')
    expect(markdown).toContain(`# Procedure Run - ${completed.procedureTitle}`)
    expect(markdown).toContain('Workspace: ACME Logistics')
    expect(markdown).toContain('Status: completed')
    expect(markdown).toContain('- Step 1')
    expect(markdown).toContain('Completed safely.')
  })

  it('needs a result for every step, or a confirmation that is kept with the run', () => {
    const data = createSeedData()
    const run = startProcedureRun(data, data.procedures[0].id, '2026-06-28T08:00:00.000Z')
    expect(() => completeProcedureRun(run, 'Looks fine')).toThrow(/Mark every step/)
    const [first, ...rest] = run.steps
    const mixed = [first, ...rest].reduce((current, step, index) => updateProcedureRunStep(current, step.stepId, { status: (['done', 'skipped', 'failed'] as const)[index % 3] }), run)
    expect(completeProcedureRun(mixed).confirmedOpenStepIds).toBeUndefined()

    const partly = updateProcedureRunStep(run, first.stepId, { status: 'done' })
    const completed = completeProcedureRun(partly, '', '2026-06-28T08:10:00.000Z', true)
    expect(completed.confirmedOpenStepIds).toEqual(rest.map((step) => step.stepId))
    expect(buildProcedureRunMarkdown(data, completed)).toContain(`Completed with ${rest.length} open steps, confirmed by local user`)
  })

  it('gives two runs started in the same millisecond their own id', () => {
    const data = createSeedData()
    const start = () => startProcedureRun(data, data.procedures[0].id, '2026-06-28T08:00:00.000Z').id
    expect(start()).not.toBe(start())
  })

  it('filters runs by workspace and excludes archived runs by default', () => {
    const data = createSeedData()
    const acmeRun = startProcedureRun(data, data.procedures.find((item) => item.workspaceId === 'ws-acme')!.id, '2026-06-28T08:00:00.000Z')
    const novaRun = startProcedureRun(data, data.procedures.find((item) => item.workspaceId === 'ws-nova')!.id, '2026-06-28T09:00:00.000Z')
    const archivedRun = { ...acmeRun, id: 'run-archived', archivedAt: '2026-06-28T10:00:00.000Z' }
    const withRuns = { ...data, procedureRuns: [acmeRun, novaRun, archivedRun] }

    expect(filterProcedureRunsForWorkspace(withRuns, 'ws-acme').map((run) => run.id)).toEqual([acmeRun.id])
    expect(filterProcedureRunsForWorkspace(withRuns, 'ws-acme', true).map((run) => run.id)).toEqual([acmeRun.id, archivedRun.id])
  })
})
