import { AlertTriangle, ChevronDown } from 'lucide-react'
import type { AuditEvent, Workspace } from '../../types'
import { formatRelativeTime } from '../../lib/browserFiles'
import { Badge } from '../panels/StatusBadge'
import { EmptyState } from '../panels/EmptyState'

export function ActivityCard({ events }: { events: AuditEvent[] }) {
  return (
    <details className="group rounded-lg border border-slate-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">Activity</span>
          <span className="mt-0.5 block text-xs text-slate-500">{events.length ? `${events.length} recent events` : 'No activity recorded'}</span>
        </div>
        <ChevronDown size={16} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="divide-y divide-slate-100 border-t border-slate-100 px-4 pb-2">
        {events.slice(0, 5).map((event) => (
          <div key={event.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 break-words text-slate-700">{event.summary}</span>
            <span className="shrink-0 text-xs text-slate-400">{formatRelativeTime(event.timestamp)}</span>
          </div>
        ))}
        {!events.length && <EmptyState text="No local activity recorded for this object yet." />}
      </div>
    </details>
  )
}

export function ScopeBadge({ workspace }: { workspace: Workspace }) {
  return (
    <div className="flex items-center gap-2 text-xs text-[#777587]">
      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
      <span>In {workspace.name}</span>
    </div>
  )
}

export function RelationGroup({ title, items, tone }: { title: string; items: string[]; tone: 'slate' | 'blue' | 'indigo' | 'amber' }) {
  const visibleItems = items.slice(0, 4)
  const hiddenItems = items.slice(4)
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600"><span>{title}</span><span className="font-normal text-slate-400">{items.length}</span></div>
      <div className="flex flex-wrap gap-1.5">
        {items.length ? visibleItems.map((item, index) => <Badge key={`${item}-${index}`} tone={tone}>{item}</Badge>) : <span className="text-xs text-slate-400">None</span>}
      </div>
      {!!hiddenItems.length && <details className="mt-2"><summary className="cursor-pointer text-xs font-medium text-indigo-600">Show {hiddenItems.length} more</summary><div className="mt-2 flex flex-wrap gap-1.5">{hiddenItems.map((item, index) => <Badge key={`${item}-more-${index}`} tone={tone}>{item}</Badge>)}</div></details>}
    </div>
  )
}

export function MissingChecklist({ fields }: { fields: string[] }) {
  return (
    <div className="grid w-full gap-2 md:grid-cols-2">
      {fields.map((field) => (
        <div key={field} className="rounded-lg border border-amber-200 bg-amber-50 p-3 shadow-sm">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 shrink-0 text-amber-700" size={16} />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-amber-950">{field}</div>
              <p className="mt-1 text-xs leading-5 text-amber-900">Add this before vendor escalation or documentation handover.</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {['Add info', 'Defer'].map((action) => (
              <button key={action} className="rounded-md border border-amber-300 bg-white px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100">{action}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function CardActions({
  onReviewed,
  onNeedsReview,
  onEdit,
  onArchive,
  onDelete,
}: {
  onReviewed: () => void
  onNeedsReview: () => void
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
      <button className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 shadow-sm hover:bg-emerald-50" onClick={onReviewed}>Mark as reviewed</button>
      <button className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 shadow-sm hover:bg-amber-50" onClick={onNeedsReview}>Needs review</button>
      <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium shadow-sm hover:bg-slate-50" onClick={onEdit}>Edit</button>
      <button className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 shadow-sm hover:bg-amber-50" onClick={onArchive}>Archive</button>
      <button className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 shadow-sm hover:bg-rose-50" onClick={onDelete}>Delete</button>
    </div>
  )
}

export function StatPill({ label, value, tone = 'slate' }: { label: string; value: number; tone?: 'slate' | 'amber' | 'green' }) {
  const toneClass = tone === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-900' : tone === 'green' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-white text-slate-900'
  return (
    <div className={`rounded-lg border p-3 shadow-sm ${toneClass}`}>
      <div className="font-mono text-2xl font-semibold">{value}</div>
      <div className="text-xs font-medium text-slate-500">{label}</div>
    </div>
  )
}
