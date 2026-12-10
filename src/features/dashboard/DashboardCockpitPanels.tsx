import { captureTitle } from '../../lib/capture'
import { renewalLabel } from '../../lib/vendors'
import { EmptyState } from '../../components/panels/EmptyState'
import { CockpitCard, MiniLine } from './DashboardPrimitives'
import type {
  DashboardCockpit,
  NetworkGapItem,
  OpenCaptureNote,
  RenewalAttentionItem,
  RenewalSummary,
  ReviewIssue,
  SetDashboardView,
} from './dashboardPanelTypes'

export function CockpitCardsPanel({
  cockpit,
  overdue,
  openCaptures,
  renewalSummary,
  renewals,
  networkGaps,
  setView,
}: {
  cockpit: DashboardCockpit
  overdue: ReviewIssue[]
  openCaptures: OpenCaptureNote[]
  renewalSummary: RenewalSummary
  renewals: RenewalAttentionItem[]
  networkGaps: NetworkGapItem[]
  setView: SetDashboardView
}) {
  return (
    <div className="mt-5 grid gap-4 xl:grid-cols-4">
      <CockpitCard title="Review overdue" count={cockpit.reviewOverdue} tone={cockpit.reviewOverdue ? 'red' : 'green'} action="Review lifecycle" onAction={() => setView('missing-info')}>
        {overdue.slice(0, 3).map((item) => <MiniLine key={item.entityId} label={item.entityName} detail={item.summary} />)}
        {!overdue.length && <EmptyState text="No overdue review items." />}
      </CockpitCard>
      <CockpitCard title="Open captures" count={cockpit.openCaptureNotes} tone={cockpit.openCaptureNotes ? 'amber' : 'green'} action="Open inbox" onAction={() => setView('capture-inbox')}>
        {openCaptures.slice(0, 3).map((item) => <MiniLine key={item.id} label={captureTitle(item)} detail={item.captureType.replaceAll('_', ' ')} />)}
        {!openCaptures.length && <EmptyState text="No raw capture notes waiting." />}
      </CockpitCard>
      <CockpitCard title="Renewal calendar" count={renewalSummary.actionRequired} tone={renewalSummary.actionRequired ? 'amber' : 'green'} action="Open renewals" onAction={() => setView('vendors-renewals')}>
        <MiniLine label="Next 30 / 60 / 90 days" detail={`${renewalSummary.next30} / ${renewalSummary.next60} / ${renewalSummary.next90} renewals`} />
        {renewalSummary.unscheduled > 0 && <MiniLine label="Unscheduled renewals" detail={`${renewalSummary.unscheduled} records need a date`} />}
        {renewals.slice(0, 3).map((item) => <MiniLine key={`${item.objectType}-${item.id}`} label={item.objectName} detail={renewalLabel(item.state)} />)}
        {!renewals.length && <EmptyState text="No renewal windows need attention." />}
      </CockpitCard>
      <CockpitCard title="Network gaps" count={cockpit.networkDocumentationGaps} tone={cockpit.networkDocumentationGaps ? 'amber' : 'green'} action="Open network" onAction={() => setView('network')}>
        {networkGaps.slice(0, 3).map((item) => <MiniLine key={item.id} label={item.objectName} detail={item.field} />)}
        {!networkGaps.length && <EmptyState text="No network documentation gaps." />}
      </CockpitCard>
    </div>
  )
}
