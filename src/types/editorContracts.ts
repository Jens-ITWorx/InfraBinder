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
} from './index'

export type EditorState =
  | { type: 'workspace'; mode: 'create' | 'edit'; item?: Workspace }
  | { type: 'site'; mode: 'create' | 'edit'; item?: Site }
  | { type: 'location'; mode: 'create' | 'edit'; item?: Location }
  | { type: 'asset'; mode: 'create' | 'edit'; item?: Asset }
  | { type: 'user'; mode: 'create' | 'edit'; item?: User }
  | { type: 'service'; mode: 'create' | 'edit'; item?: Service }
  | { type: 'procedure'; mode: 'create' | 'edit'; item?: Procedure }
  | { type: 'knownIssue'; mode: 'create' | 'edit'; item?: KnownIssue }
  | { type: 'vendor'; mode: 'create' | 'edit'; item?: Vendor }
  | { type: 'license'; mode: 'create' | 'edit'; item?: License }
  | { type: 'contract'; mode: 'create' | 'edit'; item?: Contract }
  | { type: 'networkObject'; mode: 'create' | 'edit'; item?: NetworkObject }
  | { type: 'ipAddressRecord'; mode: 'create' | 'edit'; item?: IpAddressRecord }
  | { type: 'rack'; mode: 'create' | 'edit'; item?: Rack }
  | { type: 'rackUnit'; mode: 'create' | 'edit'; item?: RackUnit; rackId?: string }
