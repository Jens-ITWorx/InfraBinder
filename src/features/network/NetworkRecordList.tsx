import type { IpAddressRecord, NetworkObject } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { networkTypeLabel } from '../../lib/networkUtils'
import { EmptyState } from '../../components/panels/EmptyState'
import { ObjectRow } from '../../components/objectDetail/ObjectDetailPrimitives'
import { ipRecordContext } from './networkRecordContext'

export function NetworkRecordList({
  data,
  isIpRegistry,
  networkObjects,
  ipAddressRecords,
  selected,
  selectedIp,
  onSelectNetworkObject,
  onSelectIpRecord,
  className,
}: {
  data: LocalFirstData
  isIpRegistry: boolean
  networkObjects: NetworkObject[]
  ipAddressRecords: IpAddressRecord[]
  selected?: NetworkObject
  selectedIp?: IpAddressRecord
  onSelectNetworkObject: (id: string) => void
  onSelectIpRecord: (id: string) => void
  className: string
}) {
  return (
    <div className={className}>
      {isIpRegistry
        ? ipAddressRecords.map((item) => (
            <button key={item.id} className={`block w-full text-left transition ${selectedIp?.id === item.id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`} aria-pressed={selectedIp?.id === item.id} onClick={() => onSelectIpRecord(item.id)}>
              <ObjectRow title={item.ipAddress} meta={`${item.status} - ${ipRecordContext(data, item)}`} badge={item.status} selected={item.id === selectedIp?.id} />
            </button>
          ))
        : networkObjects.map((item) => (
            <button key={item.id} className={`block w-full text-left transition ${selected?.id === item.id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`} aria-pressed={selected?.id === item.id} onClick={() => onSelectNetworkObject(item.id)}>
              <ObjectRow title={item.name} meta={`${networkTypeLabel(item.networkType)} - ${item.cidr || item.ipAddress || item.portLabel || `VLAN ${item.vlanId ?? 'n/a'}`}`} badge={item.status} selected={item.id === selected?.id} />
            </button>
          ))}
      {isIpRegistry && !ipAddressRecords.length && <div className="p-4"><EmptyState text="No IP address records yet. Add used, reserved or conflicting addresses so support can verify assignments quickly." /></div>}
      {!isIpRegistry && !networkObjects.length && <div className="p-4"><EmptyState text="No network objects in this tab yet. Add the first record to make handovers less dependent on memory." /></div>}
    </div>
  )
}
