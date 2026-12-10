import { Search } from 'lucide-react'
import type { SavedView, Workspace } from '../../types'
import { Badge } from '../../components/panels/StatusBadge'

export function SearchBox({
  workspace,
  query,
  searchHint,
  onQueryChange,
  onRememberSearch,
}: {
  workspace: Workspace
  query: string
  searchHint: string
  onQueryChange: (query: string) => void
  onRememberSearch: () => void
}) {
  return (
    <>
      <div className="flex items-center gap-2 rounded-md border border-[#c7c4d8] bg-white px-3 py-2 shadow-[inset_0_1px_2px_rgba(26,27,34,0.03)] focus-within:border-[#4f46e5] focus-within:ring-2 focus-within:ring-indigo-100">
        <Search size={17} className="text-[#777587]" />
        <input value={query} onChange={(event) => onQueryChange(event.target.value)} onBlur={onRememberSearch} className="w-full bg-transparent text-[13px] outline-none" placeholder="Search active workspace..." aria-label={`Search ${workspace.name} workspace`} />
        <button className="ib-primary-button min-h-8 px-3 py-1.5 text-xs" onClick={onRememberSearch}>Search</button>
      </div>
      <div className="ib-metadata mt-2 text-xs uppercase tracking-[0.04em] text-[#696878]">Scope: {workspace.name} only · {searchHint}</div>
    </>
  )
}

export function SearchMobileFiltersButton({
  filtersOpen,
  activeFilterCount,
  onFiltersOpenChange,
}: {
  filtersOpen: boolean
  activeFilterCount: number
  onFiltersOpenChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      className="mt-4 flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 md:hidden"
      onClick={() => onFiltersOpenChange(!filtersOpen)}
      aria-expanded={filtersOpen}
    >
      <span>Filters</span>
      <Badge tone={activeFilterCount ? 'blue' : 'slate'}>{activeFilterCount || 'none'}</Badge>
    </button>
  )
}

export function SavedViewsBar({
  views,
  onApplySavedView,
  onArchiveView,
}: {
  views: SavedView[]
  onApplySavedView: (view: SavedView) => void
  onArchiveView: (view: SavedView) => void
}) {
  if (!views.length) return null
  return (
    <div className="mb-4 space-y-1.5">
      <span className="ib-kicker block border-b border-[#dedce8] pb-1.5">Saved views</span>
      {views.map((view) => (
        <span key={view.id} className="flex items-center justify-between gap-1 rounded-md border border-[#e4e2eb] bg-white px-2 py-1.5 text-xs text-[#4f46e5]">
          <button className="min-w-0 flex-1 truncate text-left font-medium" onClick={() => onApplySavedView(view)}>{view.name}</button>
          <button className="rounded px-1 text-[#777587] hover:bg-[#f4f2fd]" onClick={() => onArchiveView(view)} aria-label={`Archive ${view.name}`}>×</button>
        </span>
      ))}
    </div>
  )
}

export function RecentSearchesBar({
  searches,
  onRecentSearch,
}: {
  searches: string[]
  onRecentSearch: (query: string) => void
}) {
  if (!searches.length) return null
  return (
    <div className="space-y-1.5">
      <span className="ib-kicker block border-b border-[#dedce8] pb-1.5">Recent</span>
      {searches.map((item) => <button key={item} className="block w-full truncate rounded-md px-2 py-1.5 text-left text-xs text-[#4a4958] hover:bg-white" onClick={() => onRecentSearch(item)}>{item}</button>)}
    </div>
  )
}
