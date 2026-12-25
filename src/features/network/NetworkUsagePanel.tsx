import type { IpAddressRecord } from '../../types'
import type { buildSubnetUsageReport } from '../../lib/networkReports'
import { Badge } from '../../components/panels/StatusBadge'
import { CircularMetric } from '../../components/panels/CircularMetric'
import { EmptyState } from '../../components/panels/EmptyState'
import { MetricStack } from '../../components/panels/MetricStack'

export function NetworkUsagePanel({
  workspaceName,
  usage,
  ipAddressRecords,
}: {
  workspaceName: string
  usage: ReturnType<typeof buildSubnetUsageReport>
  ipAddressRecords: IpAddressRecord[]
}) {
  const gapCount = usage.duplicateVlans.length + usage.vlansWithoutSubnet.length + usage.orphanedIpRecords.length + usage.subnets.reduce((count, subnet) => count + subnet.outsideIpIds.length, 0)
  return (
    <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="ib-kicker">Network capacity</div>
          <h3 className="mt-0.5 text-sm font-semibold text-slate-900">Subnet and VLAN usage</h3>
          <p className="text-xs text-slate-600">IP allocation, duplicate VLANs and address mapping issues for {workspaceName}.</p>
        </div>
        <Badge tone={gapCount ? 'amber' : 'green'}>{gapCount} {gapCount === 1 ? 'mapping issue' : 'mapping issues'}</Badge>
      </div>
      {usage.subnets.length
        ? (
            <div className="grid gap-3 lg:grid-cols-2 [&>*:only-child]:col-span-full">
              {usage.subnets.map((subnet) => {
                const unallocated = Math.max(0, subnet.capacity - subnet.documented)
                const utilization = subnet.capacity ? Math.round(((subnet.used + subnet.reserved + subnet.conflict) / subnet.capacity) * 100) : 0
                return (
                  <div key={subnet.subnetId} className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                    <div className="grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
                      {subnet.capacity
                        ? <CircularMetric value={utilization} label="Allocated" detail={`${subnet.capacity} usable addresses`} tone={subnet.conflict ? 'rose' : utilization >= 80 ? 'amber' : 'indigo'} size="sm" />
                        : <p className="text-xs text-slate-500">{subnet.cidr.includes(':') ? 'IPv6 range: no percentage' : 'Capacity unknown'}</p>}
                      <div className="min-w-0">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{subnet.name}</p>
                            <p className="text-xs text-slate-500">{subnet.cidr || 'CIDR missing'}{subnet.vlanId ? ` - VLAN ${subnet.vlanId}` : ''}</p>
                          </div>
                          <Badge tone={subnet.outsideIpIds.length || subnet.conflict ? 'amber' : 'blue'}>{subnet.documented} tracked</Badge>
                        </div>
                        <MetricStack
                          label={`${subnet.name} address capacity`}
                          segments={[
                            { label: 'Used', value: subnet.used, tone: 'indigo' },
                            { label: 'Reserved', value: subnet.reserved, tone: 'sky' },
                            { label: 'Available', value: subnet.available, tone: 'emerald' },
                            { label: 'Unknown', value: subnet.unknown, tone: 'amber' },
                            { label: 'Conflicts', value: subnet.conflict, tone: 'rose' },
                            ...(subnet.capacity ? [{ label: 'Unallocated', value: unallocated, tone: 'slate' as const }] : []),
                          ]}
                        />
                      </div>
                    </div>
                    {subnet.outsideIpIds.length ? <p className="mt-3 border-t border-amber-200 pt-2 text-xs font-medium text-amber-700">Outside subnet: {subnet.outsideIpIds.map((id) => ipAddressRecords.find((record) => record.id === id)?.ipAddress ?? id).join(', ')}</p> : null}
                  </div>
                )
              })}
            </div>
          )
        : <EmptyState text="No subnets documented yet. Add a subnet to calculate capacity and IP usage from the local registry." />}
      {(usage.duplicateVlans.length || usage.vlansWithoutSubnet.length || usage.orphanedIpRecords.length) ? (
        <div className="mt-3 grid gap-2 text-xs text-slate-700 lg:grid-cols-3">
          {usage.duplicateVlans.length ? <p><strong>Duplicate VLANs:</strong> {usage.duplicateVlans.map((item) => `VLAN ${item.vlanId}`).join(', ')}</p> : null}
          {usage.vlansWithoutSubnet.length ? <p><strong>VLANs without subnet:</strong> {usage.vlansWithoutSubnet.map((item) => item.name).join(', ')}</p> : null}
          {usage.orphanedIpRecords.length ? <p><strong>IP records without subnet:</strong> {usage.orphanedIpRecords.map((item) => item.ipAddress).join(', ')}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
