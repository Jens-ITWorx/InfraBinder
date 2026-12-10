import type { AdvancedSearchResult } from '../../lib/product'
import type { SearchResult } from '../../lib/workspaceTypes'
import { EmptyState } from '../../components/panels/EmptyState'
import { SearchResultCard } from './SearchResultCard'

export function SearchResultsPanel({
  results,
  query,
  workspaceName,
  onOpenResult,
}: {
  results: AdvancedSearchResult[]
  query: string
  workspaceName: string
  onOpenResult: (result: SearchResult | AdvancedSearchResult) => void
}) {
  const grouped = groupBy(results, (result) => result.type)
  return (
    <div className="mt-4 space-y-3">
      {Object.entries(grouped).map(([type, items]) => (
        <div key={type} className="rounded-lg border border-[#dedce8] bg-white p-3 shadow-[0_1px_2px_rgba(26,27,34,0.03)]">
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#eeecf3] pb-2">
            <h2 className="ib-kicker">{type}</h2>
            <span className="ib-metadata rounded-full border border-[#dedce8] bg-[#f8f6fc] px-2 py-0.5 text-xs font-semibold text-[#696878]">{items.length} results</span>
          </div>
          <div className="grid gap-3 xl:grid-cols-2 2xl:grid-cols-3 min-[2200px]:grid-cols-4">
            {items.map((result) => <SearchResultCard key={`${result.type}-${result.id}`} result={result} onOpen={() => onOpenResult(result)} />)}
          </div>
        </div>
      ))}
      {query && !results.length && <EmptyState text={`No ${workspaceName} results for "${query}". Other workspaces remain excluded from this scoped search.`} />}
    </div>
  )
}

function groupBy<T>(items: T[], getKey: (item: T) => string) {
  return items.reduce<Record<string, T[]>>((groups, item) => {
    const key = getKey(item)
    groups[key] = groups[key] ? [...groups[key], item] : [item]
    return groups
  }, {})
}
