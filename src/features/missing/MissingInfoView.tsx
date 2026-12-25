import { useMemo, useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { ObjectFocus } from '../../lib/objectFocus'
import { reviewableEntitiesForHealth, reviewFocus } from '../../lib/reportWorkspaceHealth'
import { buildMissingInformation } from '../../lib/workspaceMissingInformation'
import { buildReviewIssues } from '../../lib/lifecycle'
import { PageHeader } from '../../components/panels/PageHeader'
import { EmptyState } from '../../components/panels/EmptyState'
import { MissingInfoCard, MissingInfoTabs, ReviewIssueMini } from './MissingInfoCards'

export function MissingInfoView({ workspace, data, onOpenObject }: { workspace: Workspace; data: LocalFirstData; onOpenObject: (item: ObjectFocus) => void }) {
  const [tab, setTab] = useState('All')
  const [showAll, setShowAll] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const items = useMemo(() => buildMissingInformation(data, workspace.id), [data, workspace.id])
  const reviewIssues = useMemo(() => buildReviewIssues(reviewableEntitiesForHealth(data, workspace.id))
    .sort((a, b) => reviewRank(a.category) - reviewRank(b.category)), [data, workspace.id])
  const matches = reviewIssues.filter(item => (!category || category === item.category)
    && item.entityName.toLowerCase().includes(query.trim().toLowerCase()))
  const reviewOverdue = reviewIssues.filter((item) => item.category === 'overdue')
  const reviewNever = reviewIssues.filter((item) => item.category === 'never_reviewed')
  const reviewChanged = reviewIssues.filter((item) => item.category === 'recently_changed')
  const severityCounts = {
    critical: items.filter((item) => item.severity === 'critical').length,
    important: items.filter((item) => item.severity === 'important').length,
    low: items.filter((item) => item.severity === 'low').length,
  }
  const tabs = ['All', 'Critical', 'Assets', 'Services', 'Procedures', 'Network', 'Sites', 'Locations', 'Racks', 'Vendors', 'Licenses', 'Contracts']
  const filtered = items.filter((item) => {
    if (tab === 'All') return true
    if (tab === 'Critical') return item.severity === 'critical'
    return item.objectType === (tab === 'Network' ? tab : tab.slice(0, -1))
  })
  const severityOrder = { critical: 0, important: 1, low: 2 } as Record<string, number>
  filtered.sort((a, b) => (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3))
  const visibleItems = showAll ? filtered : filtered.slice(0, 12)
  const hiddenCount = Math.max(0, filtered.length - visibleItems.length)
  return (
    <section>
      <PageHeader title="Review Queue" description={`Missing information and review lifecycle for ${workspace.name}. Network gaps are included here and counted under Network in navigation.`} />
      <dl className="ib-signal-strip mb-5" data-testid="review-queue-signal">
        <div title="All documentation gaps, including network gaps">
          <dt>Open gaps</dt>
          <dd>{items.length}</dd>
        </div>
        <div data-tone={severityCounts.critical ? 'danger' : undefined} title="Blocks reliable handover or recovery confidence">
          <dt>Critical</dt>
          <dd>{severityCounts.critical}</dd>
        </div>
        <div data-tone={severityCounts.important ? 'warning' : undefined} title="Needed for support escalation and asset ownership">
          <dt>Important</dt>
          <dd>{severityCounts.important}</dd>
        </div>
        <div title="Improves procedure clarity and long-term maintainability">
          <dt>Low</dt>
          <dd>{severityCounts.low}</dd>
        </div>
        <div title="Lifecycle signals: overdue, never reviewed or recently changed; the same number as Review health on the overview">
          <dt>Review items</dt>
          <dd>{reviewIssues.length}</dd>
        </div>
      </dl>
      <section className="ib-card mb-5 p-4" aria-labelledby="review-issues-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="ib-section-heading"><span className="ib-section-index">01 /</span><h2 id="review-issues-heading">Review issues</h2></div>
          <p className="ib-review-breakdown">
            <span data-tone={reviewOverdue.length ? 'danger' : undefined}>{reviewOverdue.length} overdue</span>
            <span>{reviewNever.length} never reviewed</span>
            <span>{reviewChanged.length} recently changed</span>
          </p>
        </div>
        {reviewIssues.length ? (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <input className="input min-w-0 flex-1" type="search" aria-label="Filter reviews" placeholder="Find a record…" value={query} onChange={event => setQuery(event.target.value)} />
              <select aria-label="Review status" className="input w-auto" value={category} onChange={event => setCategory(event.target.value)}>
                <option value="">All statuses</option>
                <option value="overdue">Overdue</option>
                <option value="recently_changed">Recently changed</option>
                <option value="never_reviewed">Never reviewed</option>
              </select>
            </div>
            <p className="ib-review-more" role="status">{matches.length} of {reviewIssues.length} review items</p>
            <ul className="ib-review-list">
              {matches.map(item => <ReviewIssueMini key={item.entityId} item={item} type={reviewFocus(data, item.entityId)?.objectType} onOpen={() => {
                const focus = reviewFocus(data, item.entityId)
                if (focus) onOpenObject(focus)
              }} />)}
            </ul>
            {!matches.length && <button className="ib-secondary-button" onClick={() => { setQuery(''); setCategory('') }}>Clear review filters</button>}
          </>
        ) : <p className="mt-3 text-sm text-slate-600">Every record is inside its review window.</p>}
      </section>
      <div className="ib-section-heading mb-3"><span className="ib-section-index">02 /</span><h2>Missing information</h2></div>
      <MissingInfoTabs tabs={tabs} active={tab} setActive={value => { setTab(value); setShowAll(false) }} />
      <p className="ib-review-more mt-3" role="status">Showing {visibleItems.length} of {filtered.length} for this filter</p>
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

/** Overdue first, then what changed since its review, then records never reviewed. */
function reviewRank(category: string) {
  return ['overdue', 'due_soon', 'recently_changed', 'never_reviewed'].indexOf(category) >>> 0
}
