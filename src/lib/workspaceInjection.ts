import type { EntityCollection, LocalFirstData } from '../types/dataContracts'

/**
 * Collections whose records belong to a single workspace. `templates` is
 * intentionally excluded because templates are global (workspace-agnostic).
 */
const WORKSPACE_SCOPED_COLLECTIONS: EntityCollection[] = [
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
  'auditEvents',
]

type ScopedRecord = { id?: string; workspaceId?: string }

function belongsToWorkspace(collection: EntityCollection, record: ScopedRecord, workspaceId: string): boolean {
  if (collection === 'workspaces') return record.id === workspaceId
  return record.workspaceId === workspaceId
}

/**
 * Removes every record scoped to `workspaceId` from the dataset. Used on logout
 * or when an account loses access to a restricted workspace (e.g. Homelab).
 */
export function purgeWorkspaceData(data: LocalFirstData, workspaceId: string): LocalFirstData {
  const next = { ...data } as unknown as Record<EntityCollection, ScopedRecord[]>
  for (const collection of WORKSPACE_SCOPED_COLLECTIONS) {
    const items = (data as unknown as Record<EntityCollection, ScopedRecord[]>)[collection]
    if (!Array.isArray(items)) continue
    next[collection] = items.filter((item) => !belongsToWorkspace(collection, item, workspaceId))
  }
  return next as unknown as LocalFirstData
}

/**
 * Replaces every record scoped to `workspaceId` with the incoming dataset's
 * records for that workspace. Used to inject the backend-served Homelab dataset
 * into the local store for an entitled account.
 */
export function applyWorkspaceData(
  data: LocalFirstData,
  workspaceId: string,
  incoming: Partial<LocalFirstData>,
): LocalFirstData {
  const purged = purgeWorkspaceData(data, workspaceId) as unknown as Record<EntityCollection, ScopedRecord[]>
  const incomingCollections = incoming as unknown as Record<EntityCollection, ScopedRecord[] | undefined>
  for (const collection of WORKSPACE_SCOPED_COLLECTIONS) {
    const additions = incomingCollections[collection]
    if (!Array.isArray(additions) || additions.length === 0) continue
    const scopedAdditions = additions.filter((item) => belongsToWorkspace(collection, item, workspaceId))
    purged[collection] = [...(purged[collection] ?? []), ...scopedAdditions]
  }
  return purged as unknown as LocalFirstData
}

/** The records of one workspace on their own, without any other workspace. */
export function extractWorkspaceData(data: LocalFirstData, workspaceId: string): Partial<LocalFirstData> {
  const source = data as unknown as Record<EntityCollection, ScopedRecord[] | undefined>
  return Object.fromEntries(WORKSPACE_SCOPED_COLLECTIONS.map((collection) => [
    collection,
    (source[collection] ?? []).filter((item) => belongsToWorkspace(collection, item, workspaceId)),
  ])) as unknown as Partial<LocalFirstData>
}

export function hasWorkspaceData(data: LocalFirstData, workspaceId: string): boolean {
  return data.workspaces.some((workspace) => workspace.id === workspaceId)
}
