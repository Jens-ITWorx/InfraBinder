import type { ViewId } from '../../types/appContracts'
import { getEntityName } from '../../lib/lifecycle'
import { EmptyState } from '../../components/panels/EmptyState'
import { formatRelativeTime } from './dashboardCalculations'
import type { DashboardCockpit, SetDashboardView } from './dashboardPanelTypes'

export function RecentDashboardPanels({
  cockpit,
  recentActivity,
  setView,
}: {
  cockpit: DashboardCockpit
  recentActivity: { id: string; summary: string; timestamp: string }[]
  setView: SetDashboardView
}) {
  return (
    <>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Recently changed</h2>
          <div className="mt-3 divide-y divide-slate-100">
            {cockpit.recentlyChanged.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>{getEntityName(item)}</span>
                <span className="shrink-0 text-slate-400">{formatRelativeTime(item.updatedAt ?? '')}</span>
              </div>
            ))}
            {!cockpit.recentlyChanged.length && <EmptyState text="No recent object updates recorded." />}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Recent exports</h2>
          <div className="mt-3 divide-y divide-slate-100">
            {cockpit.recentExports.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>{item.summary}</span>
                <span className="shrink-0 text-slate-400">{formatRelativeTime(item.timestamp)}</span>
              </div>
            ))}
            {!cockpit.recentExports.length && <EmptyState text="No recent exports. Download a JSON backup or ZIP pack before serious editing." />}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Recent activity</h2>
          <div className="mt-3 divide-y divide-slate-100">
            {recentActivity.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>{item.summary}</span>
                <span className="shrink-0 text-slate-400">{formatRelativeTime(item.timestamp)}</span>
              </div>
            ))}
            {!recentActivity.length && <EmptyState text="No local activity yet. Create, edit, review or export something to build this workspace history." />}
          </div>
        </div>
        <DashboardQuickActions setView={setView} />
      </div>
    </>
  )
}

function DashboardQuickActions({ setView }: { setView: SetDashboardView }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold">Quick actions</h2>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {[
          ['Field mode', 'field-mode'],
          ['Search workspace', 'search'],
          ['Add asset', 'assets'],
          ['Add user', 'users'],
          ['Add procedure', 'procedures'],
          ['Add known issue', 'known-issues'],
          ['Generate documentation pack', 'pack-builder'],
          ['Open capture inbox', 'capture-inbox'],
        ].map(([label, target]) => (
          <button key={label} className="rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium hover:border-indigo-200 hover:bg-indigo-50" onClick={() => setView(target as ViewId)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
