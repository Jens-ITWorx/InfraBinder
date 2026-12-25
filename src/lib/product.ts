import type { AuditEvent } from '../types'
import { isActiveCaptureStatus } from './capture'
import { buildReviewIssues, markReviewed, type ReviewableEntity } from './lifecycle'
import { buildNetworkMissingInformation } from './networkReports'
import type { EntityCollection, LocalFirstData } from '../types/dataContracts'
import type { AppSettings } from './settings'
import { buildRenewalItems } from './vendors'
import { buildMissingInformation } from './workspaceMissingInformation'
import { listWorkspaceRecords, searchWorkspace } from './workspaceSearch'
import type { SearchResult } from './workspaceTypes'
import { addTagToItems, removeTagFromItems, taggableCollections, type TaggableCollection } from './tags'

export type AdvancedSearchArchivedFilter = 'active' | 'with' | 'only'

export interface AdvancedSearchFilters {
  objectTypes?: SearchResult['type'][]
  archived?: AdvancedSearchArchivedFilter
  needsReviewOnly?: boolean
  missingInfoOnly?: boolean
  tagIds?: string[]
  attachmentPresent?: boolean
  openCapturesOnly?: boolean
  networkTypes?: string[]
  renewalStates?: string[]
}

export type AdvancedSearchResult = SearchResult & {
  archived: boolean
  needsReview: boolean
  hasMissingInfo: boolean
}

export interface DashboardCockpit {
  needsAttention: number
  reviewOverdue: number
  openCaptureNotes: number
  expiringRenewals: number
  networkDocumentationGaps: number
  recentlyChanged: ReviewableEntity[]
  recentExports: AuditEvent[]
  criticalMissingInfo: number
}

export interface ArchivedItemSummary {
  id: string
  collection: EntityCollection
  type: string
  title: string
  context: string
  workspaceId: string
  archivedAt: string
}

export interface BackupHealth {
  status: 'no_backup' | 'overdue' | 'current'
  daysSinceBackup?: number
  message: string
}

/** Every collection that can be archived. A search type means its archived records also show in search. */
const archivableCollections: { collection: EntityCollection; type: string; searchType?: SearchResult['type'] }[] = [
  { collection: 'workspaces', type: 'Workspace' },
  ...([
    ['assets', 'Asset'],
    ['users', 'User'],
    ['services', 'Service'],
    ['procedures', 'Procedure'],
    ['commandSnippets', 'Command Snippet'],
    ['knownIssues', 'Known Issue'],
    ['sites', 'Site'],
    ['locations', 'Location'],
    ['vendors', 'Vendor'],
    ['licenses', 'License'],
    ['contracts', 'Contract'],
    ['networkObjects', 'Network'],
    ['racks', 'Rack'],
    ['captureNotes', 'Capture Note'],
    ['attachments', 'Attachment'],
    ['documents', 'Document'],
  ] as const).map(([collection, type]) => ({ collection, type, searchType: type })),
  { collection: 'ipAddressRecords', type: 'IP Address', searchType: 'Network' },
  { collection: 'rackUnits', type: 'Rack Unit' },
  { collection: 'procedureRuns', type: 'Procedure Run' },
  { collection: 'packExports', type: 'Documentation Pack' },
  { collection: 'savedViews', type: 'Saved View' },
  { collection: 'tags', type: 'Tag' },
  { collection: 'templates', type: 'Template' },
]

export const archivedItemTypes = archivableCollections.map((item) => item.type)

export function buildDashboardCockpit(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): DashboardCockpit {
  const missing = buildMissingInformation(data, workspaceId)
  const reviewIssues = buildReviewIssues(reviewableEntities(data, workspaceId), now)
  const renewals = buildRenewalItems(data, workspaceId, now)
  const openCaptureNotes = data.captureNotes.filter((note) => note.workspaceId === workspaceId && isActiveCaptureStatus(note.status) && !note.archivedAt).length
  const expiringRenewals = renewals.filter((item) => item.state === 'expired' || item.state === 'within_30' || item.state === 'within_90').length
  const networkDocumentationGaps = buildNetworkMissingInformation(data, workspaceId).length
  const reviewOverdue = reviewIssues.filter((issue) => issue.category === 'overdue').length
  const criticalMissingInfo = missing.filter((item) => item.severity === 'critical').length
  const recentlyChanged = reviewableEntities(data, workspaceId)
    .filter((item) => !item.archivedAt && item.updatedAt)
    .sort((a, b) => Date.parse(b.updatedAt ?? '') - Date.parse(a.updatedAt ?? ''))
    .slice(0, 6)
  const recentExports = (data.auditEvents ?? [])
    .filter((event) => event.workspaceId === workspaceId && event.action === 'export')
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, 5)

  return {
    needsAttention: reviewOverdue + openCaptureNotes + expiringRenewals + networkDocumentationGaps + criticalMissingInfo,
    reviewOverdue,
    openCaptureNotes,
    expiringRenewals,
    networkDocumentationGaps,
    recentlyChanged,
    recentExports,
    criticalMissingInfo,
  }
}

export function advancedSearchWorkspace(data: LocalFirstData, workspaceId: string, query: string, filters: AdvancedSearchFilters = {}): AdvancedSearchResult[] {
  if (!query.trim() && !hasSearchFilters(filters)) return []
  const archived = filters.archived ?? 'active'
  const activeResults = archived === 'only' ? [] : query.trim()
    ? uniqueResults(searchTerms(query).flatMap((term) => searchWorkspace(data, workspaceId, term)))
    : listWorkspaceRecords(data, workspaceId)
  const archivedResults = archived === 'active' ? [] : uniqueResults((query.trim() ? searchTerms(query) : ['']).flatMap((term) => searchArchivedWorkspace(data, workspaceId, term)))
  const missingIds = new Set(buildMissingInformation(data, workspaceId).map((item) => item.objectId))
  const reviewIds = new Set(buildReviewIssues(reviewableEntities(data, workspaceId)).map((item) => item.entityId))
  const taggedIds = filters.tagIds?.length ? idsWithTags(data, workspaceId, filters.tagIds) : undefined
  const renewalIds = filters.renewalStates?.length
    ? new Set(buildRenewalItems(data, workspaceId).filter((item) => filters.renewalStates!.some((state) => state === item.state || renewalStateNames[state]?.includes(item.state))).map((item) => item.objectId))
    : undefined
  const openCaptureIds = new Set(data.captureNotes.filter((note) => !note.archivedAt && isActiveCaptureStatus(note.status)).map((note) => note.id))

  return [...activeResults.map((result) => ({ ...result, archived: false })), ...archivedResults.map((result) => ({ ...result, archived: true }))]
    .map((result) => ({
      ...result,
      needsReview: reviewIds.has(result.id),
      hasMissingInfo: missingIds.has(result.id),
    }))
    .filter((result) => !filters.objectTypes?.length || filters.objectTypes.includes(result.type))
    .filter((result) => !filters.needsReviewOnly || result.needsReview)
    .filter((result) => !filters.missingInfoOnly || result.hasMissingInfo)
    .filter((result) => !taggedIds || taggedIds.has(result.id))
    .filter((result) => !renewalIds || renewalIds.has(result.id))
    .filter((result) => !filters.attachmentPresent || hasAttachment(data, workspaceId, result.id))
    .filter((result) => !filters.openCapturesOnly || (result.type === 'Capture Note' && openCaptureIds.has(result.id)))
    .filter((result) => !filters.networkTypes?.length || filters.networkTypes.includes(String(data.networkObjects.find((item) => item.id === result.id)?.networkType ?? '')))
}

/** Saved views may use these words for a group of renewal states. */
const renewalStateNames: Record<string, string[]> = { overdue: ['expired'], due_soon: ['within_30', 'within_90'] }

export function hasSearchFilters({ archived, ...filters }: AdvancedSearchFilters & { query?: string }) {
  return (archived ?? 'active') !== 'active'
    || Object.entries(filters).some(([key, value]) => key !== 'query' && (Array.isArray(value) ? value.length : value))
}

/** Archived workspaces and templates belong to no single workspace, so they are listed in each of them. */
export function listArchivedItems(data: LocalFirstData, workspaceId: string, type?: string, query = ''): ArchivedItemSummary[] {
  const q = query.trim().toLowerCase()
  return archivableCollections
    .flatMap(({ collection, type: itemType }) => collectionItems(data, collection)
      .filter((item) => item.archivedAt && (collection === 'workspaces' || collection === 'templates' || item.workspaceId === workspaceId))
      .map((item): ArchivedItemSummary => ({
        id: item.id,
        collection,
        type: itemType,
        title: entityTitle(item),
        context: archivedContext(data, item),
        workspaceId: collection === 'workspaces' ? item.id : workspaceId,
        archivedAt: item.archivedAt ?? '',
      })))
    .filter((item) => !type || item.type === type)
    .filter((item) => !q || [item.title, item.context, item.type].some((value) => String(value).toLowerCase().includes(q)))
    .sort((a, b) => Date.parse(b.archivedAt) - Date.parse(a.archivedAt))
}

export function restoreArchivedItem(data: LocalFirstData, collection: EntityCollection, id: string, now = new Date().toISOString()): LocalFirstData {
  return updateCollection(data, collection, (item) => {
    if (item.id !== id) return item
    const next = { ...item, updatedAt: now }
    delete next.archivedAt
    return next
  })
}

export function bulkArchiveItems(data: LocalFirstData, collection: EntityCollection, ids: string[], now = new Date().toISOString()): LocalFirstData {
  const selected = new Set(ids)
  return updateCollection(data, collection, (item) => selected.has(item.id) ? { ...item, archivedAt: now, updatedAt: now } : item)
}

export function bulkMarkReviewedItems(data: LocalFirstData, collection: EntityCollection, ids: string[], now = new Date().toISOString(), intervalDays?: number): LocalFirstData {
  const selected = new Set(ids)
  return updateCollection(data, collection, (item) => selected.has(item.id) ? markReviewed(item, now, intervalDays) : item)
}

export function bulkAddTagItems(data: LocalFirstData, collection: TaggableCollection, ids: string[], tagId: string): LocalFirstData {
  return addTagToItems(data, collection, ids, tagId)
}

export function bulkRemoveTagItems(data: LocalFirstData, collection: TaggableCollection, ids: string[], tagId: string): LocalFirstData {
  return removeTagFromItems(data, collection, ids, tagId)
}

export function buildBackupHealth(settings: AppSettings, now = new Date().toISOString(), maxAgeDays = 30): BackupHealth {
  if (!settings.lastBackupAt) {
    return { status: 'no_backup', message: 'No local backup has been recorded yet. Export JSON before relying on browser-local data.' }
  }
  const daysSinceBackup = Math.max(0, Math.floor((Date.parse(now) - Date.parse(settings.lastBackupAt)) / 86_400_000))
  if (!Number.isFinite(daysSinceBackup) || daysSinceBackup > maxAgeDays) {
    return { status: 'overdue', daysSinceBackup: Number.isFinite(daysSinceBackup) ? daysSinceBackup : undefined, message: 'Backup is overdue. Download a workspace or all-data JSON backup.' }
  }
  return { status: 'current', daysSinceBackup, message: 'Recent local backup recorded.' }
}

function searchArchivedWorkspace(data: LocalFirstData, workspaceId: string, query: string): SearchResult[] {
  return listArchivedItems(data, workspaceId, undefined, query).flatMap((item) => {
    const type = archivableCollections.find(({ collection }) => collection === item.collection)?.searchType
    return type ? [{ id: item.id, type, title: item.title, context: `Archived - ${item.context}`, relations: [item.type] }] : []
  })
}

function idsWithTags(data: LocalFirstData, workspaceId: string, tagIds: string[]) {
  return new Set(taggableCollections.flatMap((collection) => collectionItems(data, collection)
    .filter((item) => item.workspaceId === workspaceId && tagIds.every((tagId) => (item.tagIds as string[] | undefined)?.includes(tagId)))
    .map((item) => item.id)))
}

function hasAttachment(data: LocalFirstData, workspaceId: string, objectId: string) {
  return data.attachments.some((attachment) => attachment.workspaceId === workspaceId && attachment.linkedObjectId === objectId && !attachment.archivedAt)
}

function searchTerms(query: string) {
  const trimmed = query.trim()
  const vlanMatch = trimmed.match(/^vlan\s+(\d{1,4})$/i)
  return [trimmed, vlanMatch?.[1]].filter((term, index, terms): term is string => Boolean(term) && terms.indexOf(term) === index)
}

function uniqueResults<T extends { id: string; type: string }>(results: T[]) {
  return [...new Map(results.map((result) => [`${result.type}-${result.id}`, result])).values()]
}

function updateCollection(data: LocalFirstData, collection: EntityCollection, updater: (item: CollectionEntity) => CollectionEntity): LocalFirstData {
  const current = data[collection]
  if (!Array.isArray(current)) return data
  return {
    ...data,
    [collection]: current.map((item) => updater(item as unknown as CollectionEntity)),
  }
}

type CollectionEntity = {
  id: string
  workspaceId?: string
  name?: string
  title?: string
  displayName?: string
  fileName?: string
  rawText?: string
  archivedAt?: string
  updatedAt?: string
  [key: string]: unknown
}

function collectionItems(data: LocalFirstData, collection: EntityCollection): CollectionEntity[] {
  return (data[collection] as unknown as CollectionEntity[]) ?? []
}

function reviewableEntities(data: LocalFirstData, workspaceId: string): ReviewableEntity[] {
  return [
    ...data.workspaces.filter((workspace) => workspace.id === workspaceId),
    ...data.sites.filter((item) => item.workspaceId === workspaceId),
    ...data.locations.filter((item) => item.workspaceId === workspaceId),
    ...data.users.filter((item) => item.workspaceId === workspaceId),
    ...data.assets.filter((item) => item.workspaceId === workspaceId),
    ...data.services.filter((item) => item.workspaceId === workspaceId),
    ...data.procedures.filter((item) => item.workspaceId === workspaceId),
    ...data.commandSnippets.filter((item) => item.workspaceId === workspaceId),
    ...data.knownIssues.filter((item) => item.workspaceId === workspaceId),
    ...data.vendors.filter((item) => item.workspaceId === workspaceId),
    ...data.licenses.filter((item) => item.workspaceId === workspaceId),
    ...data.contracts.filter((item) => item.workspaceId === workspaceId),
    ...data.networkObjects.filter((item) => item.workspaceId === workspaceId),
    ...data.racks.filter((item) => item.workspaceId === workspaceId),
  ]
}

function entityTitle(item: CollectionEntity) {
  const unit = item.unit ? `U${item.unit}` : ''
  return [item.name, item.title, item.displayName, item.fileName, item.rawText?.slice(0, 72), item.ipAddress, item.label, unit, item.procedureTitle, item.id].find(Boolean) as string
}

function archivedContext(data: LocalFirstData, item: CollectionEntity) {
  const rack = data.racks.find((candidate) => candidate.id === item.rackId)
  const date = `Archived ${new Date(item.archivedAt ?? '').toLocaleDateString()}`
  return rack ? `${rack.name}${rack.archivedAt ? ', a rack that is archived too' : ''}. ${date}` : date
}
