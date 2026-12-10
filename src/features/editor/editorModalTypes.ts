import type { ScopedWorkspaceData } from '../../types/appContracts'
import type {
  Asset,
  Contract,
  IpAddressRecord,
  KnownIssue,
  License,
  Location,
  NetworkObject,
  Procedure,
  Rack,
  RackUnit,
  Service,
  Site,
  User,
  Vendor,
  Workspace,
} from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { EditorState } from '../../types/editorContracts'

export type EditorRuntimeContext = {
  workspace: Workspace
  data: LocalFirstData
  scoped: ScopedWorkspaceData
}

export type EditorSaveHandlers = {
  onSaveWorkspace: (workspace: Workspace) => void
  onSaveSite: (site: Site) => void
  onSaveLocation: (location: Location) => void
  onSaveAsset: (asset: Asset) => void
  onSaveUser: (user: User) => void
  onSaveService: (service: Service) => void
  onSaveProcedure: (procedure: Procedure) => void
  onSaveKnownIssue: (issue: KnownIssue) => void
  onSaveVendor: (vendor: Vendor) => void
  onSaveLicense: (license: License) => void
  onSaveContract: (contract: Contract) => void
  onSaveNetworkObject: (networkObject: NetworkObject) => void
  onSaveIpAddressRecord: (record: IpAddressRecord) => void
  onSaveRack: (rack: Rack) => void
  onSaveRackUnit: (unit: RackUnit) => void
}

export type EntityEditorModalProps = EditorRuntimeContext & EditorSaveHandlers & {
  editor: EditorState
  onClose: () => void
}
