import type { IpAddressRecord, NetworkObject, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { EmptyState } from '../../components/panels/EmptyState'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { IpAddressRecordDetail, NetworkDetail } from './NetworkDetailPanels'
import { NetworkRecordBrowser } from './NetworkRecordBrowser'

export function NetworkRecordContent({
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
  onEdit,
  onArchive,
  onDelete,
  onEditIpRecord,
  onArchiveIpRecord,
  onDeleteIpRecord,
  lifecycle,
  ipRecordLifecycle,
  attachmentHandlers,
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
  onEdit: (networkObject: NetworkObject) => void
  onArchive: (networkObject: NetworkObject) => void
  onDelete: (networkObject: NetworkObject) => void
  onEditIpRecord: (record: IpAddressRecord) => void
  onArchiveIpRecord: (record: IpAddressRecord) => void
  onDeleteIpRecord: (record: IpAddressRecord) => void
  lifecycle: LifecycleHandlers<NetworkObject>
  ipRecordLifecycle: LifecycleHandlers<IpAddressRecord>
  attachmentHandlers: AttachmentHandlers
}) {
  return (
    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(320px,0.78fr)_minmax(0,1.22fr)]">
      <NetworkRecordBrowser
        key={currentTabLabel}
        workspace={workspace}
        data={data}
        isIpRegistry={isIpRegistry}
        currentTabLabel={currentTabLabel}
        networkObjects={networkObjects}
        ipAddressRecords={ipAddressRecords}
        selected={selected}
        selectedIp={selectedIp}
        recordListOpen={recordListOpen}
        onToggleRecordList={onToggleRecordList}
        onSelectNetworkObject={onSelectNetworkObject}
        onSelectIpRecord={onSelectIpRecord}
      />
      {isIpRegistry
        ? selectedIp
          ? <IpAddressRecordDetail record={selectedIp} data={data} onEdit={onEditIpRecord} onArchive={onArchiveIpRecord} onDelete={onDeleteIpRecord} lifecycle={ipRecordLifecycle} />
          : <EmptyState text="No IP address registry records yet. Add important static, reserved or conflicting addresses." />
        : selected
          ? <NetworkDetail networkObject={selected} data={data} onEdit={onEdit} onArchive={onArchive} onDelete={onDelete} lifecycle={lifecycle} attachmentHandlers={attachmentHandlers} />
          : <EmptyState text="No network records in this section. Choose another section or add a network object." />}
    </div>
  )
}
