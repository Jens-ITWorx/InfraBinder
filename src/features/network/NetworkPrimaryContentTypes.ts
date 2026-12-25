import type { IpAddressRecord, NetworkObject, Rack, RackUnit, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type {
  buildPatchPanelMapping,
  buildRackLayout,
  buildSwitchPortMatrix,
} from '../../lib/networkReports'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import type { ObjectFocus } from '../../lib/objectFocus'

export type NetworkPrimaryContentProps = {
  workspace: Workspace
  data: LocalFirstData
  isIpRegistry: boolean
  isSwitchMatrix: boolean
  isPatchPanels: boolean
  isRackLayout: boolean
  currentTabLabel: string
  networkObjects: NetworkObject[]
  ipAddressRecords: IpAddressRecord[]
  racks: Rack[]
  rackUnits: RackUnit[]
  selected?: NetworkObject
  selectedIp?: IpAddressRecord
  recordListOpen: boolean
  switchPortMatrix: ReturnType<typeof buildSwitchPortMatrix> | null
  patchPanelMapping: ReturnType<typeof buildPatchPanelMapping> | null
  rackLayout: ReturnType<typeof buildRackLayout> | null
  onToggleRecordList: () => void
  onSelectNetworkObject: (id: string) => void
  onSelectIpRecord: (id: string) => void
  onEdit: (networkObject: NetworkObject) => void
  onArchive: (networkObject: NetworkObject) => void
  onDelete: (networkObject: NetworkObject) => void
  onEditIpRecord: (record: IpAddressRecord) => void
  onArchiveIpRecord: (record: IpAddressRecord) => void
  onDeleteIpRecord: (record: IpAddressRecord) => void
  onCreateRack: () => void
  onEditRack: (rack: Rack) => void
  onArchiveRack: (rack: Rack) => void
  onDeleteRack: (rack: Rack) => void
  onCreateRackUnit: (rackId: string) => void
  onEditRackUnit: (unit: RackUnit) => void
  onArchiveRackUnit: (unit: RackUnit) => void
  lifecycle: LifecycleHandlers<NetworkObject>
  ipRecordLifecycle: LifecycleHandlers<IpAddressRecord>
  rackLifecycle: LifecycleHandlers<Rack>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}
