import type { SavedView, Tag, Workspace } from '../../types'
import type { InfraData } from '../../types/dataContracts'
import type { SearchResult } from '../../lib/workspaceTypes'
import type { AdvancedSearchResult } from '../../lib/product'
import { PageHeader } from '../../components/panels/PageHeader'
import { SearchControlsPanel } from './SearchControlsPanel'
import { SearchResultsPanel } from './SearchResultsPanel'
import { useSearchViewState } from './useSearchViewState'
export { ArchiveCenterView } from './ArchiveCenterView'

export function SearchView({
  workspace,
  data,
  tags,
  savedViews,
  activeSavedViewId,
  onSavedViewApplied,
  onSaveView,
  onArchiveView,
  onOpenResult,
}: {
  workspace: Workspace
  data: InfraData
  tags: Tag[]
  savedViews: SavedView[]
  activeSavedViewId?: string
  onSavedViewApplied?: () => void
  onSaveView: (name: string, filters: SavedView['filters']) => void
  onArchiveView: (view: SavedView) => void
  onOpenResult: (result: SearchResult | AdvancedSearchResult) => void
}) {
  const search = useSearchViewState({ workspace, data, savedViews, activeSavedViewId, onSavedViewApplied, onSaveView })

  return (
    <section>
      <PageHeader title="Search Console" description={`Search name, asset tag, IP address, service, location, procedure and known issue inside ${workspace.name}.`} />
      <SearchControlsPanel
        workspace={workspace}
        query={search.query}
        searchHint={search.searchHint}
        typeFilter={search.typeFilter}
        archivedFilter={search.archivedFilter}
        needsReviewOnly={search.needsReviewOnly}
        missingInfoOnly={search.missingInfoOnly}
        tagFilter={search.tagFilter}
        attachmentPresent={search.attachmentPresent}
        openCapturesOnly={search.openCapturesOnly}
        savedViewName={search.savedViewName}
        filtersOpen={search.filtersOpen}
        activeFilterCount={search.activeFilterCount}
        tags={tags}
        activeSavedViews={search.activeSavedViews}
        recentSearches={search.recentSearches}
        onQueryChange={search.setQuery}
        onRememberSearch={() => search.rememberSearch()}
        onTypeFilterChange={search.setTypeFilter}
        onArchivedFilterChange={search.setArchivedFilter}
        onNeedsReviewOnlyChange={search.setNeedsReviewOnly}
        onMissingInfoOnlyChange={search.setMissingInfoOnly}
        onTagFilterChange={search.setTagFilter}
        onAttachmentPresentChange={search.setAttachmentPresent}
        onOpenCapturesOnlyChange={search.setOpenCapturesOnly}
        onSavedViewNameChange={search.setSavedViewName}
        onSaveCurrentView={search.saveCurrentView}
        onFiltersOpenChange={search.setFiltersOpen}
        onApplySavedView={search.applySavedView}
        onArchiveView={onArchiveView}
        onRecentSearch={(item) => { search.setQuery(item); search.rememberSearch(item) }}
      />
      <SearchResultsPanel results={search.results} query={search.query} workspaceName={workspace.name} onOpenResult={onOpenResult} />
    </section>
  )
}
