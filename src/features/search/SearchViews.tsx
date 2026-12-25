import type { SavedView, Tag, Workspace } from '../../types'
import type { InfraData, LocalFirstData } from '../../types/dataContracts'
import type { SearchResult } from '../../lib/workspaceTypes'
import type { AdvancedSearchResult } from '../../lib/product'
import { PageHeader } from '../../components/panels/PageHeader'
import { SearchControlsPanel } from './SearchControlsPanel'
import { SearchResultsPanel } from './SearchResultsPanel'
import { useSearchViewState } from './useSearchViewState'
export { ArchiveCenterView } from './ArchiveCenterView'

export function SearchView(props: Parameters<typeof WorkspaceSearch>[0]) {
  return <WorkspaceSearch key={props.workspace.id} {...props} />
}

function WorkspaceSearch({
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
      {Object.keys(search.extras).length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          The saved view also filters on {Object.values(search.extras).flat().map((value) => (tags.find((tag) => tag.id === value)?.name ?? value).replaceAll('_', ' ')).join(', ')}.
          <button type="button" className="ib-secondary-button" onClick={search.clearExtras}>Clear</button>
        </div>
      )}
      <SearchResultsPanel data={data as LocalFirstData} results={search.results} query={search.query} hasCriteria={search.hasCriteria} workspaceName={workspace.name} onOpenResult={onOpenResult} />
    </section>
  )
}
