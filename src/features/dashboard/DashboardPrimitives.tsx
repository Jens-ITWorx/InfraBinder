import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { MissingInformationItem } from '../../lib/workspaceTypes'
import { Badge, type BadgeTone } from '../../components/panels/StatusBadge'

type ReviewIssueMiniItem = {
  entityName: string
  severity: string
  category: string
  summary: string
}

export function DashboardStatCard({ label, value, icon: Icon, tone = 'slate' }: { label: string; value: string | number; icon: LucideIcon; tone?: 'slate' | 'blue' | 'amber' | 'green' | 'red' }) {
  const colors = {
    slate: 'text-slate-700',
    blue: 'text-blue-800',
    amber: 'text-amber-900',
    green: 'text-emerald-800',
    red: 'text-rose-800',
  }
  return (
    <div className={`rounded-lg border border-[#dedce8] bg-white p-3 shadow-[0_1px_2px_rgba(26,27,34,0.04)] ${colors[tone]}`}>
      <div className="flex items-center justify-between">
        <div className="ib-metadata text-xs font-medium uppercase tracking-[0.06em] opacity-80">{label}</div>
        <Icon size={15} />
      </div>
      <div className="mt-3 text-2xl font-semibold">{value}</div>
    </div>
  )
}

export function ActionTile({ title, count, detail, tone, onClick }: { title: string; count: number; detail: string; tone: BadgeTone; onClick: () => void }) {
  return (
    <button type="button" className="rounded-md border border-[#dedce8] bg-white p-3 text-left shadow-[0_1px_1px_rgba(26,27,34,0.03)] transition hover:border-[#aaa7bd] hover:bg-[#f8f6fc]" onClick={onClick}>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-sm font-semibold text-slate-950">{title}</span>
        <Badge tone={tone}>{count}</Badge>
      </div>
      <div className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">{detail}</div>
    </button>
  )
}

export function CockpitCard({ title, count, tone, action, onAction, children }: { title: string; count: number; tone: 'red' | 'amber' | 'green'; action: string; onAction: () => void; children: ReactNode }) {
  return (
    <article className="rounded-lg border border-[#dedce8] bg-white p-4 shadow-[0_1px_2px_rgba(26,27,34,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-950">{title}</div>
          <button type="button" className="mt-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50" onClick={onAction}>{action}</button>
        </div>
        <Badge tone={tone}>{count}</Badge>
      </div>
      <div className="mt-3 space-y-2">{children}</div>
    </article>
  )
}

export function MiniLine({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="rounded-md border border-[#eceaf2] bg-[#f8f6fc] px-3 py-2">
      <div className="truncate text-sm font-medium text-slate-800">{label}</div>
      <div className="mt-0.5 truncate text-xs text-slate-500">{detail}</div>
    </div>
  )
}

export function LifecycleSummaryCard({ label, count, tone }: { label: string; count: number; tone: BadgeTone }) {
  return (
    <div className="rounded-md border border-[#dedce8] bg-[#f8f6fc] p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-medium text-slate-700">{label}</div>
        <Badge tone={tone}>{count}</Badge>
      </div>
    </div>
  )
}

export function ReviewIssueMini({ item }: { item: ReviewIssueMiniItem }) {
  return (
    <div className="rounded-md border border-[#dedce8] bg-[#f8f6fc] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-sm font-medium text-slate-900">{item.entityName}</span>
        <Badge tone={item.severity === 'critical' ? 'red' : 'amber'}>{item.category.replaceAll('_', ' ')}</Badge>
      </div>
      <p className="mt-1 text-xs leading-5 text-slate-600">{item.summary}</p>
    </div>
  )
}

export function MissingMini({ item }: { item: MissingInformationItem }) {
  return (
    <div className="rounded-md border border-[#dedce8] bg-[#f8f6fc] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-sm font-medium">{item.objectName}</span>
        <Badge tone={item.severity === 'critical' ? 'red' : 'amber'}>{item.severity}</Badge>
      </div>
      <div className="mt-1 text-sm text-slate-600">{item.field}</div>
    </div>
  )
}
