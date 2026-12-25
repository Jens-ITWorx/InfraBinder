import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MissingChecklist } from '../../components/objectDetail/ObjectDetailStatusPanels'
import { startProcedureRun, updateProcedureRunStep } from '../../lib/procedureRuns'
import { createSeedData } from '../../lib/repositorySeed'
import type { ProcedureRun } from '../../types'
import { ProcedureRunPanel } from './ProcedureRunPanel'

const data = createSeedData()
const procedure = data.procedures[0]
const handlers = { onStartRun: () => startProcedureRun(data, procedure.id), onUpdateStep: () => {}, onCompleteRun: () => true, onCancelRun: () => true, onExportRun: () => {} }
const render = (run: ProcedureRun) => renderToStaticMarkup(<ProcedureRunPanel procedure={procedure} runs={[run]} handlers={handlers} />)
const completeButton = (html: string) => /<button[^>]*>\s*Complete run/.exec(html)?.[0] ?? ''

describe('procedure run panel', () => {
  it('asks for a result for every step, or an explicit confirmation, before a run can be completed', () => {
    const run = startProcedureRun(data, procedure.id)
    const open = render(run)
    expect(completeButton(open)).toContain('disabled')
    expect(open).toContain('data-testid="confirm-open-steps"')

    const done = render(run.steps.reduce((current, step) => updateProcedureRunStep(current, step.stepId, { status: 'done' }), run))
    expect(completeButton(done)).not.toContain('disabled=')
    expect(done).not.toContain('confirm-open-steps')
  })
})

describe('missing information checklist', () => {
  it('offers only what the page can do', () => {
    expect(renderToStaticMarkup(<MissingChecklist fields={['Serial number']} />)).not.toContain('<button')
    const editable = renderToStaticMarkup(<MissingChecklist fields={['Serial number']} onAddInfo={() => {}} />)
    expect(editable).toContain('Add info')
    expect(editable).not.toContain('Defer')
  })
})
