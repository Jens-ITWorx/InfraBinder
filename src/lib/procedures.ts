import type { Procedure, ProcedureStep, ProcedureStepType } from '../types'

export const procedureStepTypes: ProcedureStepType[] = [
  'instruction',
  'check',
  'decision',
  'warning',
  'command',
  'verification',
  'rollback',
  'escalation',
  'note',
]

const labels: Record<ProcedureStepType, string> = {
  instruction: 'Instruction',
  check: 'Check',
  decision: 'Decision',
  warning: 'Warning',
  command: 'Command',
  verification: 'Verification',
  rollback: 'Rollback',
  escalation: 'Escalation',
  note: 'Note',
}

export function procedureStepTypeLabel(type: ProcedureStepType) {
  return labels[type]
}

export function normalizeProcedureSteps(procedure: Pick<Procedure, 'id' | 'steps' | 'structuredSteps'>): ProcedureStep[] {
  const structured: ProcedureStep[] = procedure.structuredSteps?.length
    ? procedure.structuredSteps
    : procedure.steps.map((step, index) => ({
        id: `${procedure.id}-step-${index + 1}`,
        type: 'instruction' as const,
        text: step,
      }))

  return structured
    .map((step, index) => ({
      id: step.id || `${procedure.id}-step-${index + 1}`,
      type: procedureStepTypes.includes(step.type) ? step.type : 'instruction',
      text: step.text.trim(),
      notes: step.notes?.trim() || undefined,
    }))
    .filter((step) => step.text)
}

export function syncPlainProcedureSteps<T extends Procedure>(procedure: T): T {
  return {
    ...procedure,
    structuredSteps: normalizeProcedureSteps(procedure),
    steps: normalizeProcedureSteps(procedure).map((step) => step.text),
  }
}

export function procedureStepsMarkdown(procedure: Pick<Procedure, 'id' | 'steps' | 'structuredSteps'>) {
  const steps = normalizeProcedureSteps(procedure)
  if (!steps.length) return 'No steps documented.'
  return steps
    .map((step, index) => {
      const line = `${index + 1}. **${procedureStepTypeLabel(step.type)}:** ${step.text}`
      return step.notes ? `${line}\n   - Notes: ${step.notes}` : line
    })
    .join('\n')
}
