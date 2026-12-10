import { Cable, Layers3, ListChecks } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

function MetricGroup({ label, icon: Icon, metrics }: {
  label: string
  icon: LucideIcon
  metrics: [string, number][]
}) {
  return (
    <div className="rounded-xl border border-[var(--ib-border)] bg-[var(--ib-surface)] p-3.5">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--ib-text-muted)]">
        <Icon size={15} className="text-[var(--ib-primary)]" aria-hidden="true" />{label}
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-2">
        {metrics.map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-xs text-[var(--ib-text-muted)]">{name}</dt>
            <dd className="font-mono text-xl font-semibold text-[var(--ib-text-strong)]">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function NetworkOverviewStats({ overview, rackCount }: {
  overview: {
    vlans: number
    subnets: number
    switches: number
    documentedPorts: number
    wifi: number
    ipRecords: number
    ipConflicts: number
    missingInfo: number
  }
  rackCount: number
}) {
  return (
    <div className="mb-4 grid gap-2 lg:grid-cols-[1fr_1.25fr_1fr]">
      <MetricGroup label="Address space" icon={Layers3} metrics={[['VLANs', overview.vlans], ['Subnets', overview.subnets], ['IP records', overview.ipRecords]]} />
      <MetricGroup label="Physical inventory" icon={Cable} metrics={[['Switches', overview.switches], ['Ports', overview.documentedPorts], ['WiFi/AP', overview.wifi], ['Racks', rackCount]]} />
      <MetricGroup label="Needs attention" icon={ListChecks} metrics={[['IP conflicts', overview.ipConflicts], ['Missing information', overview.missingInfo]]} />
    </div>
  )
}
