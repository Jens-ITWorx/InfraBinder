import type { LocalFirstData } from '../types/dataContracts'
import type { ProcedureRun, ProcedureRunStep, ProcedureRunStepStatus } from '../types'
import { normalizeProcedureSteps, procedureStepTypeLabel } from './procedures'

const forbiddenRunTextPattern = /\b(password|secret|token|api\s*key|apikey|private\s*key|license\s*key)\b/i

export function startProcedureRun(data: LocalFirstData, procedureId: string, now = new Date().toISOString()): ProcedureRun {
  const procedure = data.procedures.find((item) => item.id === procedureId && !item.archivedAt)
  if (!procedure) throw new Error('Procedure not found')
  const steps = normalizeProcedureSteps(procedure).map<ProcedureRunStep>((step) => ({
    stepId: step.id,
    type: step.type,
    text: step.text,
    status: 'pending',
    notes: step.notes,
  }))
  return {
    id: `run-${procedure.id}-${compactTimestamp(now)}`,
    workspaceId: procedure.workspaceId,
    procedureId: procedure.id,
    procedureTitle: procedure.title,
    status: 'in_progress',
    createdAt: now,
    startedAt: now,
    startedBy: 'local user',
    updatedAt: now,
    steps,
  }
}

export function updateProcedureRunStep(
  run: ProcedureRun,
  stepId: string,
  patch: Partial<Pick<ProcedureRunStep, 'status' | 'notes'>>,
  now = new Date().toISOString(),
): ProcedureRun {
  if (patch.notes) assertNoRunSecrets(patch.notes)
  return {
    ...run,
    updatedAt: now,
    steps: run.steps.map((step) => {
      if (step.stepId !== stepId) return step
      const status = patch.status ?? step.status
      return {
        ...step,
        ...patch,
        status,
        completedAt: status === 'pending' ? undefined : (step.completedAt ?? now),
      }
    }),
  }
}

export function completeProcedureRun(run: ProcedureRun, verificationNotes = '', now = new Date().toISOString()): ProcedureRun {
  if (verificationNotes) assertNoRunSecrets(verificationNotes)
  return {
    ...run,
    status: 'completed',
    verificationNotes,
    completedAt: now,
    updatedAt: now,
  }
}

export function cancelProcedureRun(run: ProcedureRun, runNotes = '', now = new Date().toISOString()): ProcedureRun {
  if (runNotes) assertNoRunSecrets(runNotes)
  return {
    ...run,
    status: 'cancelled',
    runNotes,
    completedAt: now,
    updatedAt: now,
  }
}

export function filterProcedureRunsForWorkspace(data: Pick<LocalFirstData, 'procedureRuns'>, workspaceId: string, includeArchived = false) {
  return (data.procedureRuns ?? []).filter((run) => run.workspaceId === workspaceId && (includeArchived || !run.archivedAt))
}

export function filterProcedureRunsForProcedure(data: Pick<LocalFirstData, 'procedureRuns'>, procedureId: string, includeArchived = false) {
  return (data.procedureRuns ?? []).filter((run) => run.procedureId === procedureId && (includeArchived || !run.archivedAt))
}

export function normalizeProcedureRun(run: ProcedureRun, now = new Date().toISOString()): ProcedureRun {
  return {
    ...run,
    status: isProcedureRunStatus(run.status) ? run.status : 'in_progress',
    createdAt: run.createdAt ?? run.startedAt ?? now,
    startedAt: run.startedAt ?? now,
    startedBy: run.startedBy ?? 'local user',
    updatedAt: run.updatedAt ?? run.completedAt ?? run.startedAt ?? now,
    steps: Array.isArray(run.steps) ? run.steps.map(normalizeProcedureRunStep) : [],
  }
}

export function buildProcedureRunMarkdown(data: LocalFirstData, run: ProcedureRun, now = new Date().toISOString()) {
  const workspace = data.workspaces.find((item) => item.id === run.workspaceId)
  const completed = run.steps.filter((step) => step.status === 'done').length
  const failed = run.steps.filter((step) => step.status === 'failed').length
  const skipped = run.steps.filter((step) => step.status === 'skipped').length
  const pending = run.steps.filter((step) => step.status === 'pending').length
  return [
    `# Procedure Run - ${run.procedureTitle}`,
    '',
    `Workspace: ${workspace?.name ?? run.workspaceId}`,
    `Scope: ${workspace?.name ?? run.workspaceId} only`,
    `Procedure: ${run.procedureTitle}`,
    `Run status: ${run.status}`,
    `Status: ${run.status}`,
    `Started at: ${run.startedAt}`,
    `Completed at: ${run.completedAt ?? 'Not completed'}`,
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    '',
    '## Summary',
    `- Done: ${completed}`,
    `- Pending: ${pending}`,
    `- Skipped: ${skipped}`,
    `- Failed: ${failed}`,
    '',
    '## Steps',
    run.steps.length
      ? run.steps.map((step, index) => [
        `- Step ${index + 1}: ${procedureStepTypeLabel(step.type)} - ${step.text}`,
        `  - Status: ${step.status}`,
        step.completedAt ? `  - Completed at: ${step.completedAt}` : '',
        step.notes ? `  - Notes: ${step.notes}` : '',
      ].filter(Boolean).join('\n')).join('\n')
      : '- No steps captured.',
    '',
    '## Verification',
    run.verificationNotes || 'No verification notes captured.',
    '',
    '## Run Notes',
    run.runNotes || 'No run notes captured.',
  ].join('\n')
}

function normalizeProcedureRunStep(step: ProcedureRunStep): ProcedureRunStep {
  const status: ProcedureRunStepStatus = isProcedureRunStepStatus(step.status) ? step.status : 'pending'
  return {
    ...step,
    status,
    stepId: step.stepId,
    text: step.text ?? '',
    completedAt: status === 'pending' ? undefined : step.completedAt,
  }
}

function assertNoRunSecrets(value: string) {
  if (forbiddenRunTextPattern.test(value)) throw new Error('Remove password, secret, token or API key terms before saving run notes.')
}

function compactTimestamp(value: string) {
  return value.replace(/\D/g, '').slice(0, 14)
}

function isProcedureRunStatus(value: unknown): value is ProcedureRun['status'] {
  return value === 'in_progress' || value === 'completed' || value === 'cancelled'
}

function isProcedureRunStepStatus(value: unknown): value is ProcedureRunStepStatus {
  return value === 'pending' || value === 'done' || value === 'skipped' || value === 'failed'
}
