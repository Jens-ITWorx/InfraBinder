import type {
  Asset,
  Attachment,
  AuditEvent,
  CaptureNote,
  CommandSnippet,
  Contract,
  Document,
  DocumentVersion,
  IpAddressRecord,
  KnownIssue,
  License,
  Location,
  NetworkObject,
  PackExport,
  Procedure,
  ProcedureRun,
  Rack,
  RackUnit,
  SavedView,
  Service,
  Site,
  Tag,
  Template,
  User,
  Vendor,
  Workspace,
} from './index'

export type InfraData = {
  workspaces: Workspace[]
  sites: Site[]
  locations: Location[]
  users: User[]
  assets: Asset[]
  services: Service[]
  procedures: Procedure[]
  procedureRuns?: ProcedureRun[]
  commandSnippets?: CommandSnippet[]
  knownIssues: KnownIssue[]
  vendors: Vendor[]
  licenses: License[]
  contracts: Contract[]
  networkObjects: NetworkObject[]
  racks?: Rack[]
  rackUnits?: RackUnit[]
  ipAddressRecords?: IpAddressRecord[]
  captureNotes?: CaptureNote[]
  attachments?: Attachment[]
  documents?: Document[]
  documentVersions?: DocumentVersion[]
  templates?: Template[]
  packExports?: PackExport[]
}

export type LocalFirstData = InfraData & {
  ipAddressRecords: IpAddressRecord[]
  racks: Rack[]
  rackUnits: RackUnit[]
  procedureRuns: ProcedureRun[]
  commandSnippets: CommandSnippet[]
  captureNotes: CaptureNote[]
  attachments: Attachment[]
  documents: Document[]
  documentVersions: DocumentVersion[]
  packExports: PackExport[]
  tags: Tag[]
  savedViews: SavedView[]
  templates: Template[]
  auditEvents: AuditEvent[]
}

export type EntityCollection = keyof LocalFirstData
