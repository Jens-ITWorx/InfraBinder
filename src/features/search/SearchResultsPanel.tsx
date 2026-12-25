import type { AdvancedSearchResult } from '../../lib/product'
import { openResultTarget } from '../../lib/commandPalette'
import type { SearchResult } from '../../lib/workspaceTypes'
import type { LocalFirstData } from '../../types/dataContracts'
import { EmptyState } from '../../components/panels/EmptyState'
import { SearchResultCard } from './SearchResultCard'

const maxPerType = 60

export function SearchResultsPanel({
  data,
  results,
  query,
  hasCriteria,
  workspaceName,
  onOpenResult,
}: {
  data: LocalFirstData
  results: AdvancedSearchResult[]
  query: string
  /** False until there is a search term or a filter. */
  hasCriteria: boolean
  workspaceName: string
  onOpenResult: (result: SearchResult | AdvancedSearchResult) => void
}) {
  const grouped = groupBy(results, (result) => result.type)
  return (
    <div className="mt-4 space-y-3">
      {Object.entries(grouped).map(([type, items]) => (
        <div key={type} className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h2 className="ib-kicker">{type}</h2>
            <span className="ib-metadata rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-600">{items.length} {items.length === 1 ? 'result' : 'results'}</span>
          </div>
          <div className="grid gap-3 xl:grid-cols-2 2xl:grid-cols-3 min-[2200px]:grid-cols-4">
            {items.slice(0, maxPerType).map((result) => <SearchResultCard key={`${result.type}-${result.id}`} result={result} opensIn={openResultTarget(data, result).view} onOpen={() => onOpenResult(result)} />)}
          </div>
          {items.length > maxPerType && <p className="mt-2 text-sm text-slate-600">Showing the first {maxPerType} of {items.length}. Add a search term or filter to narrow this down.</p>}
        </div>
      ))}
      {!hasCriteria && <p className="text-sm text-slate-600">Enter a name, serial number, IP or MAC address to search {workspaceName}, or pick a filter to list everything that matches it.</p>}
      {hasCriteria && !results.length && <EmptyState text={`No ${workspaceName} results for ${query.trim() ? `"${query}"` : 'these filters'}. Other workspaces remain excluded from this scoped search.`} />}
    </div>
  )
}

function groupBy<T>(items: T[], getKey: (item: T) => string) {
  return items.reduce<Record<string, T[]>>((groups, item) => {
    const key = getKey(item)
    if (!groups[key]) groups[key] = []
    groups[key].push(item)
    return groups
  }, {})
}
