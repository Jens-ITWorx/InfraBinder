import { useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { MissingInformationItem } from '../../lib/workspaceTypes'
import { buildMissingInformation } from '../../lib/workspaceMissingInformation'
import { buildReviewIssues } from '../../lib/lifecycle'
import { PageHeader } from '../../components/panels/PageHeader'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { CircularMetric } from '../../components/panels/CircularMetric'
import { MetricStack } from '../../components/panels/MetricStack'
import { reviewableEntitiesForWorkspace } from '../shared/reviewHelpers'
import { LifecycleSummaryCard, MissingInfoCard, MissingInfoTabs, ReviewIssueMini, SeverityCard } from './MissingInfoCards'

export function MissingInfoView({ workspace, data, onOpenObject }: { workspace: Workspace; data: LocalFirstData; onOpenObject: (item: MissingInformationItem) => void }) {
  const [tab, setTab] = useState('All')
  const [showAll, setShowAll] = useState(false)
  const items = buildMissingInformation(data, workspace.id)
  const reviewIssues = buildReviewIssues(reviewableEntitiesForWorkspace(data, workspace.id))
  const reviewOverdue = reviewIssues.filter((item) => item.category === 'overdue')
  const reviewNever = reviewIssues.filter((item) => item.category === 'never_reviewed')
  const reviewChanged = reviewIssues.filter((item) => item.category === 'recently_changed')
  const severityCounts = {
    critical: items.filter((item) => item.severity === 'critical').length,
    important: items.filter((item) => item.severity === 'important').length,
    low: items.filter((item) => item.severity === 'low').length,
  }
  const tabs = ['All', 'Critical', 'Assets', 'Services', 'Procedures', 'Network', 'Sites']
  const filtered = items.filter((item) => {
    if (tab === 'All') return true
    if (tab === 'Critical') return item.severity === 'critical'
    if (tab === 'Assets') return item.objectType === 'Asset'
    if (tab === 'Services') return item.objectType === 'Service'
    if (tab === 'Procedures') return item.objectType === 'Procedure'
    return item.field.toLowerCase().includes(tab.toLowerCase().slice(0, -1))
  })
  const visibleItems = showAll ? filtered : filtered.slice(0, 12)
  const hiddenCount = Math.max(0, filtered.length - visibleItems.length)
  return (
    <section>
      <PageHeader title="Missing Information" description={`Documentation debt for ${workspace.name}. Each card points to an actionable missing field or context gap.`} />
      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[1.25fr_repeat(3,minmax(0,1fr))]">
        <article className="ib-card flex items-center gap-4 p-4">
          <CircularMetric value={workspace.qualityScore} label="Compliance" detail={`${items.length} open gaps`} tone={workspace.qualityScore >= 80 ? 'emerald' : workspace.qualityScore >= 60 ? 'amber' : 'rose'} size="md" />
          <div className="min-w-0 flex-1">
            <span className="ib-kicker">Documentation debt</span>
            <div className="mt-2"><MetricStack label="Gap severity" segments={[
              { label: 'Critical', value: severityCounts.critical, tone: 'rose' },
              { label: 'Important', value: severityCounts.important, tone: 'amber' },
              { label: 'Low', value: severityCounts.low, tone: 'slate' },
            ]} /></div>
          </div>
        </article>
        <SeverityCard label="Critical" count={severityCounts.critical} description="Blocks reliable handover or recovery confidence." tone="red" />
        <SeverityCard label="Important" count={severityCounts.important} description="Needed for support escalation and asset ownership." tone="amber" />
        <SeverityCard label="Low" count={severityCounts.low} description="Improves procedure clarity and long-term maintainability." tone="slate" />
      </div>
      <div className="mb-4 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Review issues</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Lifecycle signals for stale, never reviewed or recently changed documentation.</p>
          </div>
          <Badge tone={reviewIssues.length ? 'amber' : 'green'}>{reviewIssues.length} review items</Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <LifecycleSummaryCard label="Review overdue" count={reviewOverdue.length} tone="red" />
          <LifecycleSummaryCard label="Never reviewed" count={reviewNever.length} tone="amber" />
          <LifecycleSummaryCard label="Recently changed" count={reviewChanged.length} tone="blue" />
        </div>
        {!!reviewIssues.length && (
          <div className="mt-3 grid gap-3 xl:grid-cols-3">
            {reviewIssues.slice(0, 6).map((item) => <ReviewIssueMini key={`${item.entityId}-${item.category}`} item={item} />)}
          </div>
        )}
      </div>
      <MissingInfoTabs tabs={tabs} active={tab} setActive={setTab} />
      <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm leading-6 text-blue-950">
        Showing {visibleItems.length} of {filtered.length} items for this filter. Start with critical and important cards, then expand the full list when you are doing cleanup work.
      </div>
      <div className="mt-4 grid gap-3 xl:grid-cols-2">
        {visibleItems.map((item) => <MissingInfoCard key={item.id} item={item} onOpenObject={() => onOpenObject(item)} />)}
        {!filtered.length && <EmptyState text="No documentation debt in this filter. Use this view to keep handover gaps visible before they become support blockers." />}
      </div>
      {hiddenCount > 0 && (
        <div className="mt-4 flex justify-center">
          <button className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50" onClick={() => setShowAll(true)}>
            Show all {filtered.length} missing information items
          </button>
        </div>
      )}
    </section>
  )
}
