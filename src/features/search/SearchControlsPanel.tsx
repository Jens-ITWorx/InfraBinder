import type { SavedView, Tag, Workspace } from '../../types'
import type { AdvancedSearchArchivedFilter } from '../../lib/product'
import type { SearchObjectTypeFilter } from './searchControlTypes'
import { SearchFilterControls } from './SearchFilterControls'
import {
  RecentSearchesBar,
  SavedViewsBar,
  SearchBox,
  SearchMobileFiltersButton,
} from './SearchControlsSections'

export type { SearchObjectTypeFilter } from './searchControlTypes'

export function SearchControlsPanel({
  workspace,
  query,
  searchHint,
  typeFilter,
  archivedFilter,
  needsReviewOnly,
  missingInfoOnly,
  tagFilter,
  attachmentPresent,
  openCapturesOnly,
  savedViewName,
  filtersOpen,
  activeFilterCount,
  tags,
  activeSavedViews,
  recentSearches,
  onQueryChange,
  onRememberSearch,
  onTypeFilterChange,
  onArchivedFilterChange,
  onNeedsReviewOnlyChange,
  onMissingInfoOnlyChange,
  onTagFilterChange,
  onAttachmentPresentChange,
  onOpenCapturesOnlyChange,
  onSavedViewNameChange,
  onSaveCurrentView,
  onFiltersOpenChange,
  onApplySavedView,
  onArchiveView,
  onRecentSearch,
}: {
  workspace: Workspace
  query: string
  searchHint: string
  typeFilter: SearchObjectTypeFilter
  archivedFilter: AdvancedSearchArchivedFilter
  needsReviewOnly: boolean
  missingInfoOnly: boolean
  tagFilter: string
  attachmentPresent: boolean
  openCapturesOnly: boolean
  savedViewName: string
  filtersOpen: boolean
  activeFilterCount: number
  tags: Tag[]
  activeSavedViews: SavedView[]
  recentSearches: string[]
  onQueryChange: (query: string) => void
  onRememberSearch: () => void
  onTypeFilterChange: (value: SearchObjectTypeFilter) => void
  onArchivedFilterChange: (value: AdvancedSearchArchivedFilter) => void
  onNeedsReviewOnlyChange: (value: boolean) => void
  onMissingInfoOnlyChange: (value: boolean) => void
  onTagFilterChange: (value: string) => void
  onAttachmentPresentChange: (value: boolean) => void
  onOpenCapturesOnlyChange: (value: boolean) => void
  onSavedViewNameChange: (value: string) => void
  onSaveCurrentView: () => void
  onFiltersOpenChange: (value: boolean) => void
  onApplySavedView: (view: SavedView) => void
  onArchiveView: (view: SavedView) => void
  onRecentSearch: (query: string) => void
}) {
  return (
    <div className="ib-search-layout">
      <aside className="order-2 border-t border-[#dedce8] bg-[#f8f6fc] p-3 lg:order-1 lg:border-r lg:border-t-0">
        <div className="ib-kicker mb-2">Search workspace</div>
        <p className="mb-4 text-xs leading-5 text-[#696878]">Reuse focused views and jump back into recent investigations.</p>
        <SavedViewsBar views={activeSavedViews} onApplySavedView={onApplySavedView} onArchiveView={onArchiveView} />
        <RecentSearchesBar searches={recentSearches} onRecentSearch={onRecentSearch} />
      </aside>
      <div className="order-1 min-w-0 p-4 lg:order-2">
        <SearchBox workspace={workspace} query={query} searchHint={searchHint} onQueryChange={onQueryChange} onRememberSearch={onRememberSearch} />
        <SearchMobileFiltersButton filtersOpen={filtersOpen} activeFilterCount={activeFilterCount} onFiltersOpenChange={onFiltersOpenChange} />
        <SearchFilterControls
          filtersOpen={filtersOpen}
          typeFilter={typeFilter}
          archivedFilter={archivedFilter}
          needsReviewOnly={needsReviewOnly}
          missingInfoOnly={missingInfoOnly}
          tagFilter={tagFilter}
          attachmentPresent={attachmentPresent}
          openCapturesOnly={openCapturesOnly}
          savedViewName={savedViewName}
          tags={tags}
          onTypeFilterChange={onTypeFilterChange}
          onArchivedFilterChange={onArchivedFilterChange}
          onNeedsReviewOnlyChange={onNeedsReviewOnlyChange}
          onMissingInfoOnlyChange={onMissingInfoOnlyChange}
          onTagFilterChange={onTagFilterChange}
          onAttachmentPresentChange={onAttachmentPresentChange}
          onOpenCapturesOnlyChange={onOpenCapturesOnlyChange}
          onSavedViewNameChange={onSavedViewNameChange}
          onSaveCurrentView={onSaveCurrentView}
        />
      </div>
    </div>
  )
}
