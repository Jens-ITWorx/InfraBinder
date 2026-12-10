import { useEffect, useState } from 'react'
import type { LocalFirstData } from '../../types/dataContracts'
import type { SavedView, Workspace } from '../../types'
import { buildWorkspaceSearchHint } from '../../lib/workspaceSelectors'
import type { InfraData } from '../../types/dataContracts'
import type { SearchResult } from '../../lib/workspaceTypes'
import { advancedSearchWorkspace, type AdvancedSearchArchivedFilter } from '../../lib/product'
import type { SearchObjectTypeFilter } from './searchControlTypes'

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
  const [query, setQuery] = useState('LP-MAG-02')
  const [typeFilter, setTypeFilter] = useState<SearchObjectTypeFilter>('All')
  const [archivedFilter, setArchivedFilter] = useState<AdvancedSearchArchivedFilter>('active')
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false)
  const [missingInfoOnly, setMissingInfoOnly] = useState(false)
  const [tagFilter, setTagFilter] = useState('')
  const [attachmentPresent, setAttachmentPresent] = useState(false)
  const [openCapturesOnly, setOpenCapturesOnly] = useState(false)
  const [savedViewName, setSavedViewName] = useState('')
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [filtersOpen, setFiltersOpen] = useState(false)

  const searchFilters: SavedView['filters'] = {
    query,
    objectTypes: typeFilter === 'All' ? undefined : [typeFilter],
    archived: archivedFilter,
    needsReviewOnly,
    missingInfoOnly,
    tagIds: tagFilter ? [tagFilter] : undefined,
    attachmentPresent: attachmentPresent || undefined,
    openCapturesOnly: openCapturesOnly || undefined,
  }
  const results = advancedSearchWorkspace(data as LocalFirstData, workspace.id, query, {
    ...searchFilters,
    objectTypes: searchFilters.objectTypes as SearchResult['type'][] | undefined,
    archived: searchFilters.archived as AdvancedSearchArchivedFilter | undefined,
  })
  const searchHint = buildWorkspaceSearchHint(data, workspace.id)
  const activeSavedViews = savedViews.filter((view) => !view.archivedAt)
  const activeFilterCount = [
    typeFilter !== 'All',
    archivedFilter !== 'active',
    needsReviewOnly,
    missingInfoOnly,
    Boolean(tagFilter),
    attachmentPresent,
    openCapturesOnly,
  ].filter(Boolean).length

  const rememberSearch = (value = query) => {
    const trimmed = value.trim()
    if (!trimmed) return
    setRecentSearches((items) => [trimmed, ...items.filter((item) => item !== trimmed)].slice(0, 5))
  }
  const applySavedView = (view: SavedView) => {
    setQuery(view.filters.query ?? '')
    setTypeFilter((view.filters.objectTypes?.[0] as SearchResult['type'] | undefined) ?? 'All')
    setArchivedFilter((view.filters.archived as AdvancedSearchArchivedFilter | undefined) ?? 'active')
    setNeedsReviewOnly(Boolean(view.filters.needsReviewOnly))
    setMissingInfoOnly(Boolean(view.filters.missingInfoOnly))
    setTagFilter(view.filters.tagIds?.[0] ?? '')
    setAttachmentPresent(Boolean(view.filters.attachmentPresent))
    setOpenCapturesOnly(Boolean(view.filters.openCapturesOnly))
    rememberSearch(view.filters.query ?? view.name)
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
    searchHint,
    activeSavedViews,
    activeFilterCount,
    rememberSearch,
    applySavedView,
    saveCurrentView,
  }
}
