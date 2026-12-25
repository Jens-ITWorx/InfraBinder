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
import type { EditorState } from '../../types/editorContracts'

type EditorRouteActionOptions = {
  setEditor: (editor: EditorState | null) => void
}

export function buildEditorRouteActions({ setEditor }: EditorRouteActionOptions) {
  return {
    createWorkspace: () => setEditor({ type: 'workspace', mode: 'create' }),
    editWorkspace: (workspace: Workspace) => setEditor({ type: 'workspace', mode: 'edit', item: workspace }),
    createSite: () => setEditor({ type: 'site', mode: 'create' }),
    editSite: (site: Site) => setEditor({ type: 'site', mode: 'edit', item: site }),
    createLocation: () => setEditor({ type: 'location', mode: 'create' }),
    editLocation: (location: Location) => setEditor({ type: 'location', mode: 'edit', item: location }),
    createAsset: () => setEditor({ type: 'asset', mode: 'create' }),
    editAsset: (asset: Asset) => setEditor({ type: 'asset', mode: 'edit', item: asset }),
    createUser: () => setEditor({ type: 'user', mode: 'create' }),
    editUser: (user: User) => setEditor({ type: 'user', mode: 'edit', item: user }),
    createService: () => setEditor({ type: 'service', mode: 'create' }),
    editService: (service: Service) => setEditor({ type: 'service', mode: 'edit', item: service }),
    createProcedure: () => setEditor({ type: 'procedure', mode: 'create' }),
    editProcedure: (procedure: Procedure) => setEditor({ type: 'procedure', mode: 'edit', item: procedure }),
    createKnownIssue: () => setEditor({ type: 'knownIssue', mode: 'create' }),
    editKnownIssue: (issue: KnownIssue) => setEditor({ type: 'knownIssue', mode: 'edit', item: issue }),
    createVendor: () => setEditor({ type: 'vendor', mode: 'create' }),
    editVendor: (vendor: Vendor) => setEditor({ type: 'vendor', mode: 'edit', item: vendor }),
    createLicense: () => setEditor({ type: 'license', mode: 'create' }),
    editLicense: (license: License) => setEditor({ type: 'license', mode: 'edit', item: license }),
    createContract: () => setEditor({ type: 'contract', mode: 'create' }),
    editContract: (contract: Contract) => setEditor({ type: 'contract', mode: 'edit', item: contract }),
    createNetworkObject: () => setEditor({ type: 'networkObject', mode: 'create' }),
    editNetworkObject: (networkObject: NetworkObject) => setEditor({ type: 'networkObject', mode: 'edit', item: networkObject }),
    createIpAddressRecord: () => setEditor({ type: 'ipAddressRecord', mode: 'create' }),
    editIpAddressRecord: (record: IpAddressRecord) => setEditor({ type: 'ipAddressRecord', mode: 'edit', item: record }),
    createRack: () => setEditor({ type: 'rack', mode: 'create' }),
    editRack: (rack: Rack) => setEditor({ type: 'rack', mode: 'edit', item: rack }),
    createRackUnit: (rackId?: string) => setEditor({ type: 'rackUnit', mode: 'create', rackId }),
    editRackUnit: (unit: RackUnit) => setEditor({ type: 'rackUnit', mode: 'edit', item: unit }),
  }
}
