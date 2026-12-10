import type { ViewId, ScopedWorkspaceData } from '../../types/appContracts'
import { captureTitle } from '../../lib/capture'
import { buildReviewIssues } from '../../lib/lifecycle'
import type { buildDashboardCockpit } from '../../lib/product'
import { Badge } from '../../components/panels/StatusBadge'
import { ActionTile } from './DashboardPrimitives'

type SetView = (view: ViewId) => void
type Cockpit = ReturnType<typeof buildDashboardCockpit>
type ReviewIssue = ReturnType<typeof buildReviewIssues>[number]

export function DashboardActionCockpit({
  cockpit,
  overdue,
  openCaptures,
  renewalSummary,
  networkGaps,
  setView,
}: {
  cockpit: Cockpit
  overdue: ReviewIssue[]
  openCaptures: ScopedWorkspaceData['captureNotes']
  renewalSummary: { actionRequired: number; next30: number; next90: number }
  networkGaps: { objectName: string }[]
  setView: SetView
}) {
  return (
    <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-950">Action cockpit</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Start here for daily support work. The deeper reports stay below for review moments.</p>
        </div>
        <Badge tone={cockpit.needsAttention ? 'amber' : 'green'}>{cockpit.needsAttention ? `${cockpit.needsAttention} items need attention` : 'All clear'}</Badge>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <ActionTile title="Review overdue" count={cockpit.reviewOverdue} detail={overdue[0]?.entityName ?? 'Review lifecycle is current'} tone={cockpit.reviewOverdue ? 'red' : 'green'} onClick={() => setView('missing-info')} />
        <ActionTile title="Open captures" count={openCaptures.length} detail={openCaptures[0] ? captureTitle(openCaptures[0]) : 'No raw notes waiting'} tone={openCaptures.length ? 'amber' : 'green'} onClick={() => setView('capture-inbox')} />
        <ActionTile title="Renewals" count={renewalSummary.actionRequired} detail={`${renewalSummary.next30} in 30 days, ${renewalSummary.next90} in 90 days`} tone={renewalSummary.actionRequired ? 'amber' : 'green'} onClick={() => setView('vendors-renewals')} />
        <ActionTile title="Network gaps" count={cockpit.networkDocumentationGaps} detail={networkGaps[0]?.objectName ?? 'Network documentation is current'} tone={cockpit.networkDocumentationGaps ? 'amber' : 'green'} onClick={() => setView('network')} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => setView('search')}>Search workspace</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => setView('field-mode')}>Field mode</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => setView('pack-builder')}>Build pack</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => setView('settings')}>Backup & safety</button>
      </div>
    </div>
  )
}
