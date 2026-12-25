import type { LocalFirstData } from '../types/dataContracts'

export type ImportMode = 'replace' | 'merge' | 'merge-new' | 'merge-overwrite' | 'single-workspace' | 'replace-workspace' | 'import-as-new-workspace' | 'skip-conflicts'
export type CountKey = Exclude<keyof LocalFirstData, 'auditEvents'>
export type ImportCollectionKey = keyof LocalFirstData

export const countCollections: CountKey[] = [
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
]

export const mergeCollections: CountKey[] = countCollections
export const previewCollections: ImportCollectionKey[] = [...countCollections, 'auditEvents']

export const BACKUP_VERSION = 2

export interface BackupPayload {
  meta: {
    app: 'InfraBinder'
    version: typeof BACKUP_VERSION
    exportedAt: string
    scope: 'workspace' | 'all-workspaces'
    workspaceId?: string
    workspaceName?: string
    included: string
    excluded: string
  }
  data: LocalFirstData
}

export type ImportSummary = {
  scope: BackupPayload['meta']['scope']
  workspaceName?: string
  workspacesCount: number
  totalObjects: number
  auditEventsCount: number
  captureNotesCount: number
  replaceMode: 'replace-local-data'
  warnings: string[]
  data: LocalFirstData
}

export type ImportConflictType =
  | 'workspace-id'
  | 'workspace-name'
  | 'object-id'
  | 'duplicate-asset-tag'
  | 'duplicate-user-identity'
  | 'duplicate-service-name'
  | 'duplicate-procedure-title'
  | 'duplicate-command-title'
  | 'duplicate-vendor-name'
  | 'duplicate-license-name'
  | 'duplicate-contract-name'
  | 'duplicate-network-vlan'
  | 'duplicate-network-subnet'
  | 'duplicate-ip-address'
  | 'duplicate-tag-name'
  | 'duplicate-template'

export interface ImportConflict {
  type: ImportConflictType
  collection: CountKey
  incomingId: string
  localId?: string
  workspaceId?: string
  label: string
  action: 'skip-by-default'
}

export interface ImportCollectionPreview {
  collection: ImportCollectionKey
  label: string
  incomingCount: number
  localCount: number
  newCount: number
  conflictCount: number
  duplicateCount: number
  skippedCount: number
  warningCount: number
  warnings: string[]
}

export interface ImportPreview {
  scope: BackupPayload['meta']['scope']
  dataVersion: number
  workspaceName?: string
  workspaces: { id: string; name: string }[]
  counts: Record<CountKey, number>
  collections: Record<ImportCollectionKey, ImportCollectionPreview>
  collectionList: ImportCollectionPreview[]
  totalObjects: number
  conflicts: ImportConflict[]
  warnings: string[]
  /** Records whose text looks like it holds a password or key. */
  secretLocations: string[]
  data: LocalFirstData
}

export interface ImportPlan {
  mode: ImportMode
  workspaceId?: string
  collectionModes?: Partial<Record<CountKey, 'skip' | 'merge-new' | 'overwrite'>>
}

export interface ImportReport {
  mode: ImportMode
  importedCount: number
  createdCount: number
  updatedCount: number
  skippedCount: number
  conflictCount: number
  warnings: string[]
  affectedWorkspaces: string[]
}

export interface ImportResult {
  data: LocalFirstData
  report: ImportReport
}
