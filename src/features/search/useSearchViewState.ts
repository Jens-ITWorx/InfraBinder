import { useEffect, useMemo, useState } from 'react'
import type { LocalFirstData } from '../../types/dataContracts'
import type { SavedView, Workspace } from '../../types'
import { buildWorkspaceSearchHint } from '../../lib/workspaceSelectors'
import type { InfraData } from '../../types/dataContracts'
import type { SearchResult } from '../../lib/workspaceTypes'
import { advancedSearchWorkspace, hasSearchFilters, type AdvancedSearchArchivedFilter } from '../../lib/product'
import { savedViewExtras, type SavedViewExtras, type SearchObjectTypeFilter } from './searchControlTypes'

export function useSearchViewState({
  workspace,
  data,
  savedViews,
  activeSavedViewId,
  onSavedViewApplied,
  onSaveView,
}: {
  workspace: Workspace
  data: InfraData
  savedViews: SavedView[]
  activeSavedViewId?: string
  onSavedViewApplied?: () => void
  onSaveView: (name: string, filters: SavedView['filters']) => void
}) {
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<SearchObjectTypeFilter>('All')
  const [archivedFilter, setArchivedFilter] = useState<AdvancedSearchArchivedFilter>('active')
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false)
  const [missingInfoOnly, setMissingInfoOnly] = useState(false)
  const [tagFilter, setTagFilter] = useState('')
  const [attachmentPresent, setAttachmentPresent] = useState(false)
  const [openCapturesOnly, setOpenCapturesOnly] = useState(false)
  const [extras, setExtras] = useState<SavedViewExtras>({})
  const [savedViewName, setSavedViewName] = useState('')
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [filtersOpen, setFiltersOpen] = useState(false)

  const searchFilters = useMemo<SavedView['filters']>(() => ({
    ...extras,
    query,
    objectTypes: typeFilter === 'All' ? extras.objectTypes : [typeFilter],
    archived: archivedFilter,
    needsReviewOnly,
    missingInfoOnly,
    tagIds: tagFilter ? [tagFilter] : extras.tagIds,
    attachmentPresent: attachmentPresent || undefined,
    openCapturesOnly: openCapturesOnly || undefined,
  }), [extras, query, typeFilter, archivedFilter, needsReviewOnly, missingInfoOnly, tagFilter, attachmentPresent, openCapturesOnly])
  const criteria = useMemo(() => ({ ...searchFilters, objectTypes: searchFilters.objectTypes as SearchResult['type'][] | undefined, archived: archivedFilter }), [searchFilters, archivedFilter])
  const results = useMemo(() => advancedSearchWorkspace(data as LocalFirstData, workspace.id, query, criteria), [data, workspace.id, query, criteria])
  const searchHint = useMemo(() => buildWorkspaceSearchHint(data, workspace.id), [data, workspace.id])
  const activeSavedViews = useMemo(() => savedViews.filter((view) => !view.archivedAt), [savedViews])
  const activeFilterCount = [
    typeFilter !== 'All',
    archivedFilter !== 'active',
    needsReviewOnly,
    missingInfoOnly,
    Boolean(tagFilter),
    attachmentPresent,
    openCapturesOnly,
    Object.keys(extras).length,
  ].filter(Boolean).length

  const rememberSearch = (value = query) => {
    const trimmed = value.trim()
    if (!trimmed) return
    setRecentSearches((items) => [trimmed, ...items.filter((item) => item !== trimmed)].slice(0, 5))
  }
  const applySavedView = (view: SavedView) => {
    setQuery(view.filters.query ?? '')
    const [type, ...otherTypes] = view.filters.objectTypes ?? []
    const [tag, ...otherTags] = view.filters.tagIds ?? []
    setExtras(savedViewExtras(view.filters))
    setTypeFilter(type && !otherTypes.length ? type as SearchResult['type'] : 'All')
    setArchivedFilter((view.filters.archived as AdvancedSearchArchivedFilter | undefined) ?? 'active')
    setNeedsReviewOnly(Boolean(view.filters.needsReviewOnly))
    setMissingInfoOnly(Boolean(view.filters.missingInfoOnly))
    setTagFilter(tag && !otherTags.length ? tag : '')
    setAttachmentPresent(Boolean(view.filters.attachmentPresent))
    setOpenCapturesOnly(Boolean(view.filters.openCapturesOnly))
    rememberSearch(view.filters.query ?? '')
  }

  useEffect(() => {
    if (!activeSavedViewId) return
    const view = activeSavedViews.find((item) => item.id === activeSavedViewId)
    if (!view) return
    applySavedView(view)
    onSavedViewApplied?.()
  }, [activeSavedViewId, activeSavedViews, onSavedViewApplied])

  const saveCurrentView = () => {
    onSaveView(savedViewName, searchFilters)
    setSavedViewName('')
  }

  return {
    query,
    setQuery,
    typeFilter,
    setTypeFilter,
    archivedFilter,
    setArchivedFilter,
    needsReviewOnly,
    setNeedsReviewOnly,
    missingInfoOnly,
    setMissingInfoOnly,
    tagFilter,
    setTagFilter,
    attachmentPresent,
    setAttachmentPresent,
    openCapturesOnly,
    setOpenCapturesOnly,
    savedViewName,
    setSavedViewName,
    recentSearches,
    filtersOpen,
    setFiltersOpen,
    results,
    hasCriteria: Boolean(query.trim() || hasSearchFilters(criteria)),
    extras,
    clearExtras: () => setExtras({}),
    searchHint,
    activeSavedViews,
    activeFilterCount,
    rememberSearch,
    applySavedView,
    saveCurrentView,
  }
}
