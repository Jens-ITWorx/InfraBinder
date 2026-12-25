import type { ReactNode } from 'react'
import type { AuditEvent } from '../../types'
import type { IntegritySeverity } from '../../lib/dataIntegrity'
import type { PlatformHealthItem } from '../../lib/platformReadiness'
import { formatRelativeTime } from '../../lib/browserFiles'
import { EmptyState } from '../../components/panels/EmptyState'
import { Badge } from '../../components/panels/StatusBadge'

export function SettingsSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <article className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
      <div className="ib-kicker mb-1">Platform settings</div>
      <h2 className="text-base font-semibold tracking-[-0.015em] text-slate-950">{title}</h2>
      <p className="mt-1 text-[13px] leading-5 text-slate-600">{description}</p>
      <div className="mt-4">{children}</div>
    </article>
  )
}

export function SettingLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <span className="text-slate-500">{label}</span>
      <span className="min-w-0 truncate text-right font-medium text-slate-900">{value}</span>
    </div>
  )
}

export function DataSafetyCount({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <div className="ib-kicker">{label}</div>
      <div className="mt-1 text-lg font-semibold text-slate-950">{value}</div>
    </div>
  )
}

export function PlatformHealthRow({ item }: { item: PlatformHealthItem }) {
  const tone = item.status === 'ok' ? 'green' : item.status === 'critical' ? 'red' : item.status === 'warning' ? 'amber' : 'slate'
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <span className="min-w-0 text-sm font-semibold text-slate-900">{item.label}</span>
        <Badge tone={tone}>{item.status}</Badge>
      </div>
      <p className="mt-1 text-[13px] leading-5 text-slate-600">{item.message}</p>
    </div>
  )
}

export function IntegrityCount({ label, value, severity }: { label: string; value: number; severity: IntegritySeverity }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <div className="ib-kicker">{label}</div>
      <div className={`mt-1 text-lg font-semibold ${severity === 'critical' ? 'text-rose-700' : severity === 'warning' ? 'text-amber-700' : 'text-slate-700'}`}>{value}</div>
    </div>
  )
}

export function ReviewDefaultInput({ label, value, onChange }: { label: string; value: number; onChange: (days: number) => void }) {
  return (
    <label className="block rounded-md border border-slate-200 bg-slate-50 p-3">
      <span className="ib-kicker block">{label}</span>
      <span className="mt-2 flex items-center gap-2">
        <input className="input min-w-0" type="number" min={1} value={value} onChange={(event) => onChange(Number(event.target.value || 1))} />
        <span className="text-xs font-medium text-slate-500">days</span>
      </span>
    </label>
  )
}

export function ActivityCard({ events }: { events: AuditEvent[] }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Activity</h3>
        <Badge>{events.length} events</Badge>
      </div>
      <div className="divide-y divide-slate-100">
        {events.slice(0, 5).map((event) => (
          <div key={event.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 break-words text-slate-700">{event.summary}</span>
            <span className="shrink-0 text-xs text-slate-400">{formatRelativeTime(event.timestamp)}</span>
          </div>
        ))}
        {!events.length && <EmptyState text="No local activity recorded for this object yet." />}
      </div>
    </section>
  )
}

export function PreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="ib-kicker">{label}</div>
      <div className="mt-1 truncate text-sm font-semibold text-slate-950">{value}</div>
    </div>
  )
}
