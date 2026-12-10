import type { RenewalCalendarWindow } from '../../lib/vendors'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'

type RenewalItem = {
  id: string
  objectName: string
  objectType: string
  vendorName: string
  sourceDateField: string
  state: string
  label: string
  daysUntil?: number
  date?: string
}

type RenewalSummary = {
  total: number
  expired: number
  next30: number
  next60: number
  next90: number
  unscheduled: number
  actionRequired: number
}

export function RenewalCalendarPanel({
  workspaceName,
  renewalWindow,
  renewals,
  renewalSummary,
  onRenewalWindowChange,
  onExportMarkdown,
  onExportCsv,
}: {
  workspaceName: string
  renewalWindow: RenewalCalendarWindow
  renewals: RenewalItem[]
  renewalSummary: RenewalSummary
  onRenewalWindowChange: (value: RenewalCalendarWindow) => void
  onExportMarkdown: () => void
  onExportCsv: () => void
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Renewal calendar</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Scope: {workspaceName} only. Filter renewal windows for handover planning and export the local calendar as Markdown or CSV.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onExportMarkdown}>Export Markdown</button>
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onExportCsv}>Export CSV</button>
          <Badge tone={renewalSummary.actionRequired ? 'amber' : 'green'}>{renewalSummary.actionRequired ? `${renewalSummary.actionRequired} calendar signals` : 'No immediate renewals'}</Badge>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <RenewalFilterButton label="All" value="all" active={renewalWindow} count={renewalSummary.total} onChange={onRenewalWindowChange} />
        <RenewalFilterButton label="Expired" value="expired" active={renewalWindow} count={renewalSummary.expired} onChange={onRenewalWindowChange} />
        <RenewalFilterButton label="Next 30" value="next_30" active={renewalWindow} count={renewalSummary.next30} onChange={onRenewalWindowChange} />
        <RenewalFilterButton label="Next 60" value="next_60" active={renewalWindow} count={renewalSummary.next60} onChange={onRenewalWindowChange} />
        <RenewalFilterButton label="Next 90" value="next_90" active={renewalWindow} count={renewalSummary.next90} onChange={onRenewalWindowChange} />
        <RenewalFilterButton label="Unscheduled" value="unscheduled" active={renewalWindow} count={renewalSummary.unscheduled} onChange={onRenewalWindowChange} />
      </div>
      <div className="space-y-3">
        {renewals.map((item) => <RenewalRow key={item.id} item={item} />)}
        {!renewals.length && <EmptyState text="No renewals match this filter. Add renewal or expiry dates to licenses and contracts, or switch calendar window." />}
      </div>
    </div>
  )
}

function RenewalRow({ item }: { item: RenewalItem }) {
  const tone = item.state === 'expired' ? 'red' : item.state === 'within_30' || item.state === 'within_90' ? 'amber' : item.state === 'current' ? 'green' : 'slate'
  return (
    <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center">
      <div>
        <div className="font-medium text-slate-950">{item.objectName}</div>
        <div className="mt-1 text-sm text-slate-600">{item.objectType} - {item.vendorName} - {item.sourceDateField}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={tone}>{item.label}</Badge>
        {item.daysUntil !== undefined && <span className="rounded-full bg-white px-2 py-1 text-xs font-medium text-slate-600">{item.daysUntil} days</span>}
        <span className="font-mono text-xs text-slate-500">{item.date || 'No date'}</span>
      </div>
    </div>
  )
}

function RenewalFilterButton({ label, value, active, count, onChange }: { label: string; value: RenewalCalendarWindow; active: RenewalCalendarWindow; count: number; onChange: (value: RenewalCalendarWindow) => void }) {
  return (
    <button
      aria-label={label}
      className={`rounded-lg border px-3 py-2 text-left text-sm ${active === value ? 'border-indigo-200 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'}`}
      onClick={() => onChange(value)}
    >
      <span className="block font-semibold">{label}</span>
      <span className="text-xs text-slate-500">{count} items</span>
    </button>
  )
}
