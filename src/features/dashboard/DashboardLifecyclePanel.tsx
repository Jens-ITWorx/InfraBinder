import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { LifecycleSummaryCard, ReviewIssueMini } from './DashboardPrimitives'
import type { ReviewIssue } from './dashboardPanelTypes'

export function LifecyclePanel({
  overdue,
  neverReviewed,
  recentlyChanged,
  recentlyReviewedCount,
  reviewIssues,
}: {
  overdue: ReviewIssue[]
  neverReviewed: ReviewIssue[]
  recentlyChanged: ReviewIssue[]
  recentlyReviewedCount: number
  reviewIssues: ReviewIssue[]
}) {
  return (
    <div className="mt-5 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Documentation Lifecycle</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Review health for current workspace documentation. Archived objects are excluded.</p>
        </div>
        <Badge tone={overdue.length ? 'red' : reviewIssues.length ? 'amber' : 'green'}>{reviewIssues.length ? `${reviewIssues.length} review items` : 'current'}</Badge>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <LifecycleSummaryCard label="Review overdue" count={overdue.length} tone="red" />
        <LifecycleSummaryCard label="Never reviewed" count={neverReviewed.length} tone="amber" />
        <LifecycleSummaryCard label="Recently updated" count={recentlyChanged.length} tone="blue" />
        <LifecycleSummaryCard label="Recently reviewed" count={recentlyReviewedCount} tone="green" />
      </div>
      <div className="mt-4 grid gap-3 xl:grid-cols-3">
        {[...overdue, ...neverReviewed, ...recentlyChanged].slice(0, 6).map((item) => <ReviewIssueMini key={`${item.entityId}-${item.category}`} item={item} />)}
        {!reviewIssues.length && <EmptyState text="No lifecycle review issues. Documentation in this workspace is inside its review window." />}
      </div>
    </div>
  )
}
