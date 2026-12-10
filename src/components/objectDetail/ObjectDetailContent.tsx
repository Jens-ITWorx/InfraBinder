import { ChevronDown, MoreHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import type { KnownIssue } from '../../types'
import type { ReviewableEntity } from '../../lib/lifecycle'
import { getReviewState, reviewStatusFromState } from '../../lib/lifecycle'
import { formatDateLabel } from '../../lib/browserFiles'
import { Badge } from '../panels/StatusBadge'

export function DetailPanel({
  title,
  subtitle,
  actions,
  actionHandlers = {},
  children,
}: {
  title: string
  subtitle: string
  actions: string[]
  actionHandlers?: Record<string, () => void>
  children: ReactNode
}) {
  const primaryActions = actions.filter((action, index) => index === 0 || action === 'Edit')
  const secondaryActions = actions.filter((action) => !primaryActions.includes(action))
  return (
    <article className="min-w-0 rounded-xl border border-[#dedee7] bg-white p-4 shadow-[var(--ib-shadow-card)] sm:p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-[#eeecf3] pb-4 md:flex-row md:items-start">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-semibold tracking-[-0.025em] text-[#1a1b22]">{title}</h2>
          <p className="mt-1 text-[13px] leading-5 text-[#696878]">{subtitle}</p>
        </div>
        <div className="hidden items-start gap-2 md:flex">
          {primaryActions.map((action, index) => (
            <button key={action} className={`rounded-md px-3 py-2 text-xs font-semibold shadow-sm ${index === 0 ? 'border border-[#4338ca] bg-[#4f46e5] text-white hover:bg-[#3525cd]' : 'border border-[#d7d4e2] text-[#4a4958] hover:bg-[#f4f2fd]'}`} onClick={actionHandlers[action]}>{action}</button>
          ))}
          {!!secondaryActions.length && (
            <details className="relative">
              <summary data-testid="detail-more-actions" className="flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-md border border-[#d7d4e2] px-2.5 text-xs font-semibold text-[#4a4958] hover:bg-[#f4f2fd]"><MoreHorizontal size={15} /> More</summary>
              <div className="absolute right-0 top-10 z-20 grid w-52 gap-1 rounded-lg border border-[#dedee7] bg-white p-1.5 shadow-[var(--ib-shadow-floating)]">
                {secondaryActions.map((action) => (
                  <button key={action} className={`rounded-md px-3 py-2 text-left text-xs font-medium hover:bg-[#f5f5f9] ${action === 'Delete' ? 'text-rose-700' : 'text-[#4a4958]'}`} onClick={actionHandlers[action]}>{action}</button>
                ))}
              </div>
            </details>
          )}
        </div>
        <div className="md:hidden">
          <div className="flex flex-wrap gap-2">
            {primaryActions.map((action, index) => (
              <button key={action} className={`rounded-lg px-3 py-2 text-xs font-medium shadow-sm ${index === 0 ? 'bg-indigo-700 text-white hover:bg-indigo-600' : 'border border-slate-200 text-slate-700 hover:bg-slate-50'}`} onClick={actionHandlers[action]}>{action}</button>
            ))}
          </div>
          {!!secondaryActions.length && (
            <details className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
              <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <MoreHorizontal size={14} /> More actions
              </summary>
              <div className="mt-2 flex flex-wrap gap-2">
                {secondaryActions.map((action) => (
                  <button key={action} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100" onClick={actionHandlers[action]}>{action}</button>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </article>
  )
}

export function InfoGrid({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid min-w-0 overflow-hidden rounded-lg border border-[#e4e2eb] sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0 border-b border-[#eeecf3] px-3 py-2.5 last:border-b-0 sm:odd:border-r sm:[&:nth-last-child(-n+2)]:border-b-0">
          <dt className="text-xs font-medium text-[#777587]">{label}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-[#33333d]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="ib-kicker mb-2 border-b border-[#eeecf3] pb-1.5">{title}</h3>
      <div className="flex min-w-0 flex-wrap gap-2 break-words">{children}</div>
    </section>
  )
}

export function IssueInline({ issue }: { issue: KnownIssue }) {
  return (
    <div className="w-full rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <div className="font-medium">{issue.title}</div>
      <div className="mt-1 leading-6">{issue.impact}</div>
    </div>
  )
}

export function ReviewMetadataCard({ item }: { item: ReviewableEntity }) {
  const state = getReviewState(item)
  const status = reviewStatusFromState(item)
  const tone = status === 'current' ? 'green' : status === 'stale' || state.category === 'overdue' ? 'red' : status === 'needs_review' ? 'amber' : 'slate'
  return (
    <details className="group rounded-lg border border-[#e4e2eb] bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5">
        <div className="min-w-0">
          <span className="text-xs font-semibold text-[#33333d]">Review</span>
          <span className="ml-2 text-xs text-[#777587]">{state.note}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge tone={tone}>{state.label}</Badge>
          <ChevronDown size={14} className="text-[#777587] transition group-open:rotate-180" />
        </div>
      </summary>
      <div className="grid gap-px border-t border-[#eeecf3] bg-[#eeecf3] sm:grid-cols-4">
        <MetaPill label="Status" value={status.replaceAll('_', ' ')} />
        <MetaPill label="Reviewed" value={formatDateLabel(item.lastReviewedAt, 'Never')} />
        <MetaPill label="Next review" value={formatDateLabel(item.nextReviewAt, 'Not scheduled')} />
        <MetaPill label="Updated" value={formatDateLabel(item.updatedAt, 'Unknown')} />
      </div>
    </details>
  )
}

export function MetaPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[#faf9fc] px-3 py-2">
      <div className="text-xs font-medium text-[#777587]">{label}</div>
      <div className="mt-0.5 min-w-0 truncate text-xs font-medium text-[#272832]">{value}</div>
    </div>
  )
}
