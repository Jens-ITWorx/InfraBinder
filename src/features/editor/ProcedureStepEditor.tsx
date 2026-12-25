import { ArrowDown, ArrowUp, X } from 'lucide-react'
import type { ProcedureStep, ProcedureStepType } from '../../types'
import { procedureStepTypeLabel, procedureStepTypes } from '../../lib/procedures'
import { newRecordId } from '../../lib/recordIds'
import { SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'

export function ProcedureStepEditor({ steps, error, onChange }: { steps: ProcedureStep[]; error?: string; onChange: (steps: ProcedureStep[]) => void }) {
  const addStep = () => {
    onChange([...steps, { id: newRecordId('step', 'procedure'), type: 'instruction', text: '' }])
  }
  const updateStep = (index: number, patch: Partial<ProcedureStep>) => {
    onChange(steps.map((step, stepIndex) => stepIndex === index ? { ...step, ...patch } : step))
  }
  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= steps.length) return
    const next = [...steps]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    onChange(next)
  }

  return (
    <div className="mt-4">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Structured steps</span>
        <button type="button" data-testid="add-procedure-step" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100" onClick={addStep}>Add step</button>
      </div>
      <div className="mt-3 space-y-3">
        {steps.map((step, index) => (
          <div key={step.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-indigo-700">Step {String(index + 1).padStart(2, '0')}</span>
              <div className="flex items-center gap-1">
                <button type="button" className="rounded p-1 text-slate-500 hover:bg-white" onClick={() => moveStep(index, -1)} aria-label={`Move step ${index + 1} up`}><ArrowUp size={14} /></button>
                <button type="button" className="rounded p-1 text-slate-500 hover:bg-white" onClick={() => moveStep(index, 1)} aria-label={`Move step ${index + 1} down`}><ArrowDown size={14} /></button>
                <button type="button" className="rounded p-1 text-slate-500 hover:bg-white hover:text-rose-600" onClick={() => onChange(steps.filter((_, stepIndex) => stepIndex !== index))} aria-label={`Remove step ${index + 1}`}><X size={14} /></button>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-[180px_minmax(0,1fr)]">
              <SelectInput testId="procedure-step-type" label="Step type" value={step.type} onChange={(type) => updateStep(index, { type: type as ProcedureStepType })} options={procedureStepTypes.map((type) => [type, procedureStepTypeLabel(type)] as [string, string])} />
              <TextInput testId="procedure-step-text" label="Step text" value={step.text} onChange={(text) => updateStep(index, { text })} />
            </div>
            <TextAreaInput testId="procedure-step-notes" label="Step notes" value={step.notes ?? ''} onChange={(notes) => updateStep(index, { notes })} />
          </div>
        ))}
        {!steps.length && <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-500">No steps yet. Add instruction, check, decision, warning, command, verification, rollback or escalation steps.</div>}
      </div>
      {error ? <div className="mt-1 text-xs font-medium text-rose-700">{error}</div> : null}
    </div>
  )
}
