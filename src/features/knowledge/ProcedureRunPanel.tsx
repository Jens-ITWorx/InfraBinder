import { useState } from 'react'
import type { Procedure, ProcedureRun } from '../../types'
import type { ProcedureRunHandlers } from '../../types/viewContracts'
import { procedureStepTypeLabel } from '../../lib/procedures'
import { Badge } from '../../components/panels/StatusBadge'
import { Section } from '../../components/objectDetail/ObjectDetailPrimitives'

export function ProcedureRunPanel({ procedure, runs, handlers }: { procedure: Procedure; runs: ProcedureRun[]; handlers: ProcedureRunHandlers }) {
  const sortedRuns = [...runs].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
  const activeRun = sortedRuns.find((run) => run.status === 'in_progress')
  const latestRun = activeRun ?? sortedRuns[0]
  const [verificationNotes, setVerificationNotes] = useState('')
  const [cancelNotes, setCancelNotes] = useState('')

  return (
    <Section title="Execution mode">
      <div className="space-y-3">
        <div className="rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-sm leading-6 text-indigo-950">
          <div className="font-semibold">Run this procedure locally</div>
          <p>This creates a browser-local run log. It is copy/export only: no ticketing, assignment, SLA or remote command execution.</p>
        </div>
        {!activeRun && (
          <button type="button" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" onClick={() => handlers.onStartRun(procedure)}>
            Start run
          </button>
        )}
        {latestRun ? (
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">Run started {latestRun.startedAt}</div>
                <div className="text-xs text-slate-500">By {latestRun.startedBy} · {latestRun.completedAt ? `Completed ${latestRun.completedAt}` : 'In progress'}</div>
              </div>
              <Badge tone={latestRun.status === 'completed' ? 'green' : latestRun.status === 'cancelled' ? 'amber' : 'blue'}>{latestRun.status.replaceAll('_', ' ')}</Badge>
            </div>
            <div className="space-y-2">
              {latestRun.steps.map((step, index) => (
                <div key={step.stepId} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono text-xs text-indigo-700">{String(index + 1).padStart(2, '0')}</span>
                    <Badge tone={step.status === 'done' ? 'green' : step.status === 'failed' ? 'amber' : step.status === 'skipped' ? 'slate' : 'blue'}>{step.status}</Badge>
                    <Badge>{procedureStepTypeLabel(step.type)}</Badge>
                    <span className="font-medium text-slate-800">{step.text}</span>
                  </div>
                  <textarea
                    className="input min-h-16 text-sm"
                    disabled={latestRun.status !== 'in_progress'}
                    defaultValue={step.notes ?? ''}
                    placeholder="Run note for this step"
                    onBlur={(event) => {
                      if (event.target.value !== (step.notes ?? '')) handlers.onUpdateStep(latestRun, step.stepId, { notes: event.target.value })
                    }}
                  />
                  {latestRun.status === 'in_progress' && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(['done', 'skipped', 'failed', 'pending'] as const).map((status) => (
                        <button key={status} type="button" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100" onClick={() => handlers.onUpdateStep(latestRun, step.stepId, { status })}>
                          Mark {status}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {latestRun.status === 'in_progress' ? (
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Verification notes</span>
                  <textarea className="input min-h-20" value={verificationNotes} onChange={(event) => setVerificationNotes(event.target.value)} placeholder="What proved the procedure worked?" />
                  <button type="button" className="mt-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-600" onClick={() => { handlers.onCompleteRun(latestRun, verificationNotes); setVerificationNotes('') }}>
                    Complete run
                  </button>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Cancel notes</span>
                  <textarea className="input min-h-20" value={cancelNotes} onChange={(event) => setCancelNotes(event.target.value)} placeholder="Why was this run stopped?" />
                  <button type="button" className="mt-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => { handlers.onCancelRun(latestRun, cancelNotes); setCancelNotes('') }}>
                    Cancel run
                  </button>
                </label>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => handlers.onExportRun(latestRun)}>
                  Download run report
                </button>
                <button type="button" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" onClick={() => handlers.onStartRun(procedure)}>
                  Start another run
                </button>
              </div>
            )}
            {sortedRuns.length > 1 && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Recent run history</div>
                <div className="flex flex-wrap gap-2">
                  {sortedRuns.slice(0, 4).map((run) => <Badge key={run.id}>{run.status} · {run.startedAt}</Badge>)}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-500">No procedure runs captured yet.</div>
        )}
      </div>
    </Section>
  )
}
