import type { SavedView, Tag } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { newRecordId } from './recordIds'

export const taggableCollections = [
  'sites',
  'locations',
  'users',
  'assets',
  'services',
  'procedures',
  'commandSnippets',
  'knownIssues',
  'captureNotes',
  'networkObjects',
  'ipAddressRecords',
  'racks',
  'vendors',
  'licenses',
  'contracts',
  'documents',
] as const

export type TaggableCollection = typeof taggableCollections[number]

export function validateTagDraft(input: Partial<Tag>) {
  const errors: string[] = []
  if (!input.name?.trim()) errors.push('Tag name is required.')
  if (!input.workspaceId?.trim()) errors.push('Workspace is required.')
  return { errors }
}

export function validateSavedViewDraft(input: Partial<SavedView>) {
  const errors: string[] = []
  if (!input.name?.trim()) errors.push('Saved view name is required.')
  if (!input.workspaceId?.trim()) errors.push('Workspace is required.')
  if (!input.filters || typeof input.filters !== 'object') errors.push('Saved view filters are required.')
  return { errors }
}

export function tagsForWorkspace(data: LocalFirstData, workspaceId: string, includeArchived = false) {
  return data.tags.filter((tag) => tag.workspaceId === workspaceId && (includeArchived || !tag.archivedAt))
}

export function tagNames(data: Pick<LocalFirstData, 'tags'>, item: { tagIds?: string[] }) {
  return data.tags.filter((tag) => item.tagIds?.includes(tag.id)).map((tag) => tag.name).join(', ') || 'None'
}

export function savedViewsForWorkspace(data: LocalFirstData, workspaceId: string, includeArchived = false) {
  return data.savedViews.filter((view) => view.workspaceId === workspaceId && (includeArchived || !view.archivedAt))
}

export function createTag(data: LocalFirstData, workspaceId: string, name: string, now = new Date().toISOString()) {
  const normalized = name.trim()
  const existing = data.tags.find((tag) => tag.workspaceId === workspaceId && tag.name.toLowerCase() === normalized.toLowerCase() && !tag.archivedAt)
  if (existing) return { data, tag: existing, created: false }
  const tag: Tag = {
    id: newRecordId(`tag-${workspaceId.replace(/^ws-/, '')}`, slug(normalized)),
    workspaceId,
    name: normalized,
    variant: 'slate',
    description: '',
    createdAt: now,
    updatedAt: now,
  }
  return { data: { ...data, tags: [tag, ...data.tags] }, tag, created: true }
}

export function createSavedView(data: LocalFirstData, view: Omit<SavedView, 'id' | 'createdAt' | 'updatedAt'>, now = new Date().toISOString()) {
  const savedView: SavedView = {
    ...view,
    id: newRecordId(`view-${view.workspaceId.replace(/^ws-/, '')}`, slug(view.name)),
    createdAt: now,
    updatedAt: now,
  }
  return { data: { ...data, savedViews: [savedView, ...data.savedViews] }, savedView }
}

export function archiveSavedView(data: LocalFirstData, viewId: string, now = new Date().toISOString()) {
  return {
    ...data,
    savedViews: data.savedViews.map((view) => view.id === viewId ? { ...view, archivedAt: now, updatedAt: now } : view),
  }
}

export function addTagToItems(data: LocalFirstData, collection: TaggableCollection, ids: string[], tagId: string) {
  return updateTagIds(data, collection, ids, (tagIds) => [...new Set([...tagIds, tagId])])
}

export function removeTagFromItems(data: LocalFirstData, collection: TaggableCollection, ids: string[], tagId: string) {
  return updateTagIds(data, collection, ids, (tagIds) => tagIds.filter((id) => id !== tagId))
}

export function sanitizeTagIds(data: LocalFirstData) {
  const sameWorkspaceTagIds = (workspaceId: string, tagIds: string[] = []) =>
    tagIds.filter((tagId) => data.tags.some((tag) => tag.id === tagId && tag.workspaceId === workspaceId && !tag.archivedAt))
  return {
    ...data,
    ...Object.fromEntries(taggableCollections.map((collection) => [
      collection,
      (data[collection] as unknown as TaggableEntity[]).map((item) => ({
        ...item,
        tagIds: sameWorkspaceTagIds(item.workspaceId, item.tagIds),
      })),
    ])),
    savedViews: data.savedViews.map((view) => ({
      ...view,
      filters: {
        ...view.filters,
        tagIds: sameWorkspaceTagIds(view.workspaceId, view.filters.tagIds),
      },
    })),
  } as LocalFirstData
}

function updateTagIds(data: LocalFirstData, collection: TaggableCollection, ids: string[], updater: (tagIds: string[]) => string[]) {
  const selected = new Set(ids)
  const current = data[collection] as unknown as TaggableEntity[]
  return {
    ...data,
    [collection]: current.map((item) => selected.has(item.id) ? { ...item, tagIds: updater(item.tagIds ?? []) } : item),
  } as LocalFirstData
}

type TaggableEntity = {
  id: string
  workspaceId: string
  tagIds?: string[]
  [key: string]: unknown
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40) || 'tag'
}
