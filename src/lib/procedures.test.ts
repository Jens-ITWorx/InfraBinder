import { describe, expect, it } from 'vitest'
import type { Procedure } from '../types'
import { normalizeProcedureSteps, procedureStepsMarkdown, procedureStepTypeLabel, syncPlainProcedureSteps } from './procedures'

describe('procedure step helpers', () => {
  const baseProcedure: Procedure = {
    id: 'proc-test',
    workspaceId: 'ws-acme',
    title: 'Reset label printer',
    category: 'Support',
    purpose: 'Restore printing',
    whenToUse: 'Queue hangs',
    requirements: [],
    steps: ['Power-cycle printer', 'Clear queue'],
    verification: 'Print test label',
    escalation: '',
    relatedAssetIds: [],
    relatedServiceIds: [],
    qualityScore: 80,
    missingFields: [],
  }

  it('normalizes legacy plain steps as instruction steps', () => {
    const steps = normalizeProcedureSteps(baseProcedure)

    expect(steps).toEqual([
      { id: 'proc-test-step-1', type: 'instruction', text: 'Power-cycle printer' },
      { id: 'proc-test-step-2', type: 'instruction', text: 'Clear queue' },
    ])
  })

  it('preserves structured step types and filters empty steps', () => {
    const steps = normalizeProcedureSteps({
      ...baseProcedure,
      structuredSteps: [
        { id: 's1', type: 'warning', text: 'Do not unplug the print server', notes: 'Coordinate with warehouse.' },
        { id: 's2', type: 'command', text: 'Restart-Service Spooler' },
        { id: 's3', type: 'note', text: '' },
      ],
    })

    expect(steps.map((step) => step.type)).toEqual(['warning', 'command'])
    expect(steps[0].notes).toBe('Coordinate with warehouse.')
  })

  it('renders structured steps to Markdown with type labels and notes', () => {
    const markdown = procedureStepsMarkdown({
      ...baseProcedure,
      structuredSteps: [
        { id: 's1', type: 'check', text: 'Confirm printer is powered on' },
        { id: 's2', type: 'rollback', text: 'Restore previous queue mapping', notes: 'Use only when verification fails.' },
      ],
    })

    expect(markdown).toContain('1. **Check:** Confirm printer is powered on')
    expect(markdown).toContain('2. **Rollback:** Restore previous queue mapping')
    expect(markdown).toContain('   - Notes: Use only when verification fails.')
  })

  it('syncs plain steps from structured steps for existing counters and search', () => {
    const next = syncPlainProcedureSteps({
      ...baseProcedure,
      structuredSteps: [
        { id: 's1', type: 'decision', text: 'If printer is offline, continue with network checks' },
        { id: 's2', type: 'verification', text: 'Print a test label' },
      ],
    })

    expect(next.steps).toEqual([
      'If printer is offline, continue with network checks',
      'Print a test label',
    ])
  })

  it('labels every supported step type for UI and exports', () => {
    expect(procedureStepTypeLabel('instruction')).toBe('Instruction')
    expect(procedureStepTypeLabel('command')).toBe('Command')
    expect(procedureStepTypeLabel('escalation')).toBe('Escalation')
  })
})
