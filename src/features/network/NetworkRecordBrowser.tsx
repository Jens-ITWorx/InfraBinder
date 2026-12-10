import { useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { networkTypeLabel } from '../../lib/networkUtils'
import { ipRecordContext } from './networkRecordContext'
import type { IpAddressRecord, NetworkObject, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { Badge } from '../../components/panels/StatusBadge'
import { NetworkRecordList } from './NetworkRecordList'

export function NetworkRecordBrowser({
  workspace,
  data,
  isIpRegistry,
  currentTabLabel,
  networkObjects,
  ipAddressRecords,
  selected,
  selectedIp,
  recordListOpen,
  onToggleRecordList,
  onSelectNetworkObject,
  onSelectIpRecord,
}: {
  workspace: Workspace
  data: LocalFirstData
  isIpRegistry: boolean
  currentTabLabel: string
  networkObjects: NetworkObject[]
  ipAddressRecords: IpAddressRecord[]
  selected?: NetworkObject
  selectedIp?: IpAddressRecord
  recordListOpen: boolean
  onToggleRecordList: () => void
  onSelectNetworkObject: (id: string) => void
  onSelectIpRecord: (id: string) => void
}) {
  const [filter, setFilter] = useState('')
  const query = filter.trim().toLowerCase()
  const matches = (values: Array<string | number | undefined>) => values.some((value) => String(value ?? '').toLowerCase().includes(query))
  const visibleObjects = !isIpRegistry && query
    ? networkObjects.filter((item) => matches([item.name, networkTypeLabel(item.networkType), item.cidr, item.ipAddress, item.portLabel, item.vlanId, item.status]))
    : networkObjects
  const visibleIps = isIpRegistry && query
    ? ipAddressRecords.filter((item) => matches([item.ipAddress, item.status, ipRecordContext(data, item)]))
    : ipAddressRecords
  const total = isIpRegistry ? ipAddressRecords.length : networkObjects.length
  const count = isIpRegistry ? visibleIps.length : visibleObjects.length

  return (
    <div className="min-w-0 self-start rounded-lg border border-slate-200 bg-white shadow-sm xl:sticky xl:top-4">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-slate-50 xl:hidden"
        onClick={onToggleRecordList}
        aria-expanded={recordListOpen}
        aria-controls="network-record-picker"
      >
        <span>
          <span className="block text-sm font-semibold">{recordListOpen ? 'Hide records' : 'Show records'}</span>
          <span className="text-xs text-slate-500">{isIpRegistry ? 'IP registry list' : currentTabLabel}</span>
        </span>
        <span className="flex items-center gap-2"><Badge tone="blue">{total} records</Badge><ChevronDown size={16} aria-hidden="true" className={recordListOpen ? 'rotate-180' : ''} /></span>
      </button>
      <div className="hidden items-center justify-between gap-2 border-b border-slate-200 p-3 xl:flex">
        <span className="text-sm font-semibold">{total} records</span>
        <Badge tone="blue">Scope: {workspace.name} only</Badge>
      </div>
      <div id="network-record-picker" className={recordListOpen ? 'block' : 'hidden xl:block'}>
        {total > 0 && (
          <div className="border-y border-slate-200 p-2.5 xl:border-t-0">
            <label className="flex items-center gap-2 rounded-md border border-[var(--ib-border-strong)] bg-[var(--ib-surface-low)] px-2.5 focus-within:outline-2 focus-within:outline-[var(--ib-primary)]">
              <Search size={15} aria-hidden="true" />
              <span className="sr-only">Filter network records</span>
              <input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter records…" className="min-h-10 min-w-0 w-full bg-transparent text-sm" />
            </label>
          </div>
        )}
        {query && !count
          ? <div className="p-3 text-sm" role="status">No matching records. <button type="button" className="font-medium text-[var(--ib-primary-strong)] underline" onClick={() => setFilter('')}>Clear filter</button></div>
          : (
              <NetworkRecordList
                data={data}
                isIpRegistry={isIpRegistry}
                networkObjects={visibleObjects}
                ipAddressRecords={visibleIps}
                selected={selected}
                selectedIp={selectedIp}
                onSelectNetworkObject={onSelectNetworkObject}
                onSelectIpRecord={onSelectIpRecord}
                className="max-h-[min(55vh,32rem)] divide-y divide-slate-100 overflow-auto xl:max-h-[60vh]"
              />
            )}
      </div>
    </div>
  )
}
