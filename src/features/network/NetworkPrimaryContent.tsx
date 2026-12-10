import { NetworkRecordContent } from './NetworkRecordContent'
import { NetworkSpecialPrimaryContent } from './NetworkSpecialPrimaryContent'
import type { NetworkPrimaryContentProps } from './NetworkPrimaryContentTypes'

export function NetworkPrimaryContent(props: NetworkPrimaryContentProps) {
  if (props.isSwitchMatrix || props.isPatchPanels || props.isRackLayout) {
    return <NetworkSpecialPrimaryContent {...props} />
  }

  const {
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
  } = props

  return (
    <NetworkRecordContent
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
      onEdit={onEdit}
      onArchive={onArchive}
      onDelete={onDelete}
      onEditIpRecord={onEditIpRecord}
      onArchiveIpRecord={onArchiveIpRecord}
      onDeleteIpRecord={onDeleteIpRecord}
      lifecycle={lifecycle}
      ipRecordLifecycle={ipRecordLifecycle}
      attachmentHandlers={attachmentHandlers}
    />
  )
}
