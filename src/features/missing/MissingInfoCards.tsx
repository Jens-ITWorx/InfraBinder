import type { MissingInformationItem } from '../../lib/workspaceTypes'
import type { buildReviewIssues } from '../../lib/lifecycle'
import { Badge } from '../../components/panels/StatusBadge'

export function SeverityCard({ label, count, description, tone }: { label: string; count: number; description: string; tone: 'red' | 'amber' | 'slate' }) {
  const colors = {
    red: 'border-rose-200 bg-rose-50 text-rose-900',
    amber: 'border-amber-200 bg-amber-50 text-amber-950',
    slate: 'border-slate-200 bg-white text-slate-900',
  }
  return (
    <article className={`rounded-lg border p-3 shadow-sm sm:p-4 ${colors[tone]}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-semibold">{label}</div>
        <div className="font-mono text-2xl font-semibold">{count}</div>
      </div>
      <p className="mt-2 text-sm leading-6 opacity-80">{description}</p>
    </article>
  )
}

export function MissingInfoCard({ item, onOpenObject }: { item: MissingInformationItem; onOpenObject: () => void }) {
  const tone = item.severity === 'critical' ? 'red' : item.severity === 'important' ? 'amber' : 'slate'
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-semibold">{item.objectName}</div>
          <p className="mt-1 text-sm text-slate-600">{item.objectType} missing: {item.field}</p>
        </div>
        <Badge tone={tone}>{item.severity}</Badge>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Impact</div>
          <p className="mt-1 text-sm leading-6 text-slate-700">{item.impact}</p>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Suggested action</div>
          <p className="mt-1 text-sm font-medium leading-6 text-blue-950">{item.suggestedAction}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <button className="ib-primary-button" onClick={onOpenObject}>Open object</button>
        <button className="ib-secondary-button" onClick={onOpenObject}>Add missing information</button>
      </div>
    </article>
  )
}

export function LifecycleSummaryCard({ label, count, tone }: { label: string; count: number; tone: 'red' | 'amber' | 'blue' | 'green' | 'slate' }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-medium text-slate-700">{label}</div>
        <Badge tone={tone}>{count}</Badge>
      </div>
    </div>
  )
}

export function ReviewIssueMini({ item }: { item: ReturnType<typeof buildReviewIssues>[number] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-900">{item.entityName}</span>
        <Badge tone={item.severity === 'critical' ? 'red' : 'amber'}>{item.category.replaceAll('_', ' ')}</Badge>
      </div>
      <p className="mt-1 text-xs leading-5 text-slate-600">{item.summary}</p>
    </div>
  )
}

export function MissingInfoTabs({ tabs, active, setActive }: { tabs: string[]; active: string; setActive: (tab: string) => void }) {
  return (
    <div className="-mx-1 flex snap-x gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 shadow-sm sm:mx-0">
      {tabs.map((tab) => (
        <button key={tab} className={`shrink-0 snap-start whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ${active === tab ? 'bg-indigo-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`} onClick={() => setActive(tab)}>
          {tab}
        </button>
      ))}
    </div>
  )
}
