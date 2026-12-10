import type { ViewId } from '../../types/appContracts'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { MiniLine } from './DashboardPrimitives'

type SetView = (view: ViewId) => void

export function SavedViewsAndTagsPanel({
  savedViews,
  taggedAttention,
  setView,
}: {
  savedViews: { id: string; name: string; description?: string }[]
  taggedAttention: { name: string; tag?: { variant?: 'slate' | 'green' | 'amber' | 'red' | 'blue' | 'indigo' }; count: number }[]
  setView: SetView
}) {
  return (
    <div className="mt-5 grid gap-5 xl:grid-cols-2">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Saved views</h2>
          <button className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => setView('search')}>Open Search</button>
        </div>
        <div className="mt-3 grid gap-2">
          {savedViews.map((view) => <MiniLine key={view.id} label={view.name} detail={view.description || 'Reusable workspace filter'} />)}
          {!savedViews.length && <EmptyState text="No saved views yet. Save useful search filters so recurring documentation checks start faster." />}
        </div>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Tagged attention</h2>
          <Badge tone="blue">Workspace tags</Badge>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {taggedAttention.map((item) => (
            <div key={item.name} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-800">{item.name}</span>
                <Badge tone={item.tag?.variant ?? 'slate'}>{item.count}</Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
