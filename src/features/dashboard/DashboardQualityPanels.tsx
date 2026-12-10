import { Badge } from '../../components/panels/StatusBadge'
import { QualityBar } from '../../components/panels/QualityBar'
import { EmptyState } from '../../components/panels/EmptyState'
import { MissingMini } from './DashboardPrimitives'
import type { MissingInformationItem, SetDashboardView } from './dashboardPanelTypes'

export function QualityAndMissingPanel({
  qualityRows,
  missing,
  setView,
}: {
  qualityRows: readonly (readonly [string, number])[]
  missing: MissingInformationItem[]
  setView: SetDashboardView
}) {
  const criticalMissing = missing.filter((item) => item.severity === 'critical')
  return (
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Documentation quality by category</h2>
          <Badge tone="blue">Active workspace</Badge>
        </div>
        <div className="space-y-4">
          {qualityRows.map(([label, score]) => (
            <div key={label} className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-700">{label}</span>
              <QualityBar score={score} />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Critical missing info</h2>
          <button className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => setView('missing-info')}>Open Missing Info</button>
        </div>
        <div className="mt-4 space-y-3">
          {criticalMissing.slice(0, 4).map((item) => <MissingMini key={item.id} item={item} />)}
          {!criticalMissing.length && missing.slice(0, 4).map((item) => <MissingMini key={item.id} item={item} />)}
          {!missing.length && <EmptyState text="No documentation debt in this workspace." />}
        </div>
      </div>
    </div>
  )
}
