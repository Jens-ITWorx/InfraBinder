import type { Asset, Attachment, CaptureNote, CommandSnippet, Contract, Document, DocumentVersion, IpAddressRecord, KnownIssue, License, Location, NetworkObject, PackExport, Procedure, ProcedureRun, Rack, RackUnit, SavedView, Service, Site, Tag, Template, User, Vendor, Workspace } from '../types'
import type { EntityCollection } from '../types/dataContracts'

export type { EntityCollection, LocalFirstData } from '../types/dataContracts'

export type Entity =
  | Workspace
  | Site
  | Location
  | User
  | Asset
  | Service
  | Procedure
  | ProcedureRun
  | CommandSnippet
  | KnownIssue
  | Vendor
  | License
  | Contract
  | NetworkObject
  | IpAddressRecord
  | Rack
  | RackUnit
  | CaptureNote
  | Attachment
  | Document
  | DocumentVersion
  | PackExport
  | Tag
  | SavedView
  | Template

export const collections: EntityCollection[] = [
  'workspaces',
  'sites',
  'locations',
  'users',
  'assets',
  'services',
  'procedures',
  'procedureRuns',
  'commandSnippets',
  'knownIssues',
  'vendors',
  'licenses',
  'contracts',
  'networkObjects',
  'ipAddressRecords',
  'racks',
  'rackUnits',
  'captureNotes',
  'attachments',
  'documents',
  'documentVersions',
  'packExports',
  'tags',
  'savedViews',
  'templates',
  'auditEvents',
]
