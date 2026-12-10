import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { formatDate } from './dashboardCalculations'
import type { ProcedurePolicySummary, SetDashboardView } from './dashboardPanelTypes'

export function ProcedureReviewQueuePanel({
  procedurePolicySummary,
  procedureReviewQueue,
  setView,
}: {
  procedurePolicySummary: ProcedurePolicySummary
  procedureReviewQueue: ProcedurePolicySummary['queue']
  setView: SetDashboardView
}) {
  return (
    <div className="mt-5 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Procedure review queue</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Category-based policies keep critical runbooks fresher than slower-moving reference procedures.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={procedurePolicySummary.overdueCount ? 'red' : procedurePolicySummary.needsReviewCount ? 'amber' : 'green'}>{procedurePolicySummary.needsReviewCount} queued</Badge>
          <button className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => setView('procedures')}>Open Procedures</button>
        </div>
      </div>
      <div className="grid gap-3 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="grid gap-2 sm:grid-cols-2">
          {procedurePolicySummary.byPolicy.map((item) => (
            <div key={item.policyId} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-800">{item.policyLabel}</span>
                <Badge tone={item.queuedCount ? 'amber' : 'slate'}>{item.intervalDays}d</Badge>
              </div>
              <div className="mt-1 text-xs leading-5 text-slate-500">{item.count} procedures - {item.queuedCount} queued</div>
            </div>
          ))}
          {!procedurePolicySummary.byPolicy.length && <EmptyState text="No procedures are available for policy review yet." />}
        </div>
        <div className="grid gap-2">
          {procedureReviewQueue.slice(0, 5).map((item) => (
            <div key={`${item.procedureId}-${item.category}`} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                <Badge tone={item.severity === 'critical' ? 'red' : 'amber'}>{item.category.replaceAll('_', ' ')}</Badge>
              </div>
              <div className="mt-1 text-xs leading-5 text-slate-600">{item.policyLabel} - every {item.effectiveIntervalDays} days - next review {item.effectiveNextReviewAt ? formatDate(item.effectiveNextReviewAt) : 'not scheduled'}</div>
            </div>
          ))}
          {!procedureReviewQueue.length && <EmptyState text="No procedure reviews are due. Critical runbooks are inside their policy window." />}
        </div>
      </div>
    </div>
  )
}
