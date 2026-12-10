import type { AdvancedSearchResult } from '../../lib/product'
import type { SearchResult } from '../../lib/workspaceTypes'
import { commandTargetView } from '../../lib/commandPalette'
import { Badge } from '../../components/panels/StatusBadge'
import { QualityBar } from '../../components/panels/QualityBar'

export function SearchResultCard({ result, onOpen }: { result: SearchResult | AdvancedSearchResult; onOpen: () => void }) {
  return (
    <article className="rounded-md border border-[#e4e2eb] bg-[#fdfcff] p-3 transition hover:border-[#aaa7bd] hover:bg-white">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="break-words text-[13px] font-semibold text-[#272832]">{result.title}</div>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#696878]">{result.context}</p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          <Badge tone={result.type === 'Known Issue' ? 'amber' : result.type === 'Asset' ? 'blue' : result.type === 'Network' ? 'indigo' : 'slate'}>{result.type}</Badge>
          {'archived' in result && result.archived && <Badge tone="amber">Archived</Badge>}
          {'needsReview' in result && result.needsReview && <Badge tone="red">Needs review</Badge>}
          {'hasMissingInfo' in result && result.hasMissingInfo && <Badge tone="amber">Missing info</Badge>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {result.relations.filter(Boolean).slice(0, 5).map((relation) => <Badge key={relation}>{relation}</Badge>)}
      </div>
      {typeof result.qualityScore === 'number' && <div className="mt-3"><QualityBar score={result.qualityScore} /></div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-500">Opens in {commandTargetView(result.type).replaceAll('-', ' ')}</span>
        <button
          type="button"
          className="ib-primary-button min-h-8 px-3 py-1.5 text-xs"
          onClick={onOpen}
          data-testid={`open-search-result-${result.type.toLowerCase().replaceAll(' ', '-')}-${result.id}`}
        >
          Open result
        </button>
      </div>
    </article>
  )
}
