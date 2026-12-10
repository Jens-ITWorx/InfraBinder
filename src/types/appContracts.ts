import type {
  Asset,
  Attachment,
  CaptureNote,
  CommandSnippet,
  Contract,
  Document,
  DocumentVersion,
  KnownIssue,
  License,
  Location,
  NetworkObject,
  IpAddressRecord,
  PackExport,
  Procedure,
  ProcedureRun,
  Rack,
  RackUnit,
  SavedView,
  Service,
  Site,
  Tag,
  User,
  Vendor,
} from './index'

export type ViewId =
  | 'workspaces'
  | 'dashboard'
  | 'field-mode'
  | 'search'
  | 'assets'
  | 'users'
  | 'sites'
  | 'network'
  | 'services'
  | 'procedures'
  | 'known-issues'
  | 'vendors-renewals'
  | 'missing-info'
  | 'assistant'
  | 'doc-generator'
  | 'pack-builder'
  | 'documentation-center'
  | 'global-templates'
  | 'capture-inbox'
  | 'archive-center'
  | 'settings'
  | 'import-export'
  | 'profile'
  | 'not-found'

export type ScopedWorkspaceData = {
  sites: Site[]
  locations: Location[]
  users: User[]
  assets: Asset[]
  services: Service[]
  procedures: Procedure[]
  procedureRuns: ProcedureRun[]
  commandSnippets: CommandSnippet[]
  knownIssues: KnownIssue[]
  vendors: Vendor[]
  licenses: License[]
  contracts: Contract[]
  networkObjects: NetworkObject[]
  ipAddressRecords: IpAddressRecord[]
  racks: Rack[]
  rackUnits: RackUnit[]
  captureNotes: CaptureNote[]
  attachments: Attachment[]
  documents: Document[]
  documentVersions: DocumentVersion[]
  packExports: PackExport[]
  tags: Tag[]
  savedViews: SavedView[]
}
