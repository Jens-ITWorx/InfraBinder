import {
  NetworkPatchPanelContent,
  NetworkRackLayoutContent,
  NetworkSwitchMatrixContent,
} from './NetworkSpecialPanels'
import type { NetworkPrimaryContentProps } from './NetworkPrimaryContentTypes'

export function NetworkSpecialPrimaryContent({
  workspace,
  data,
  isSwitchMatrix,
  isPatchPanels,
  isRackLayout,
  racks,
  rackUnits,
  switchPortMatrix,
  patchPanelMapping,
  rackLayout,
  onCreateRack,
  onEditRack,
  onArchiveRack,
  onDeleteRack,
  onCreateRackUnit,
  onEditRackUnit,
  onArchiveRackUnit,
  rackLifecycle,
  attachmentHandlers,
  objectFocus,
}: NetworkPrimaryContentProps) {
  if (isSwitchMatrix && switchPortMatrix) {
    return <NetworkSwitchMatrixContent workspace={workspace} data={data} switchPortMatrix={switchPortMatrix} />
  }

  if (isPatchPanels && patchPanelMapping) {
    return <NetworkPatchPanelContent workspace={workspace} patchPanelMapping={patchPanelMapping} />
  }

  if (isRackLayout && rackLayout) {
    return (
      <NetworkRackLayoutContent
        workspace={workspace}
        data={data}
        racks={racks}
        rackUnits={rackUnits}
        rackLayout={rackLayout}
        onCreateRack={onCreateRack}
        onEditRack={onEditRack}
        onArchiveRack={onArchiveRack}
        onDeleteRack={onDeleteRack}
        onCreateRackUnit={onCreateRackUnit}
        onEditRackUnit={onEditRackUnit}
        onArchiveRackUnit={onArchiveRackUnit}
        rackLifecycle={rackLifecycle}
        attachmentHandlers={attachmentHandlers}
        objectFocus={objectFocus}
      />
    )
  }

  return null
}
