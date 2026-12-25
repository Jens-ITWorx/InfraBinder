import type { AdvancedSearchResult } from '../../lib/product'
import type { SearchResult } from '../../lib/workspaceTypes'
import { DomainMark } from '../../components/domain/DomainMark'
import { Badge } from '../../components/panels/StatusBadge'
import { QualityBar } from '../../components/panels/QualityBar'

export function SearchResultCard({ result, opensIn, onOpen }: { result: SearchResult | AdvancedSearchResult; opensIn: string; onOpen: () => void }) {
  return (
    <article className="rounded-md border border-slate-200 bg-white p-3 transition hover:border-slate-400 hover:bg-white">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <DomainMark type={result.type} />
        <div className="min-w-0 flex-[1_1_12rem]">
          <div className="break-words text-[13px] font-semibold text-slate-900">{result.title}</div>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{result.context}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Badge>{result.type}</Badge>
          {'archived' in result && result.archived && <span className="ib-review-category">archived</span>}
          {'needsReview' in result && result.needsReview && <span className="ib-review-category" data-tone="warning">needs review</span>}
          {'hasMissingInfo' in result && result.hasMissingInfo && <span className="ib-review-category" data-tone="warning">missing info</span>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {result.relations.filter(Boolean).slice(0, 5).map((relation) => <Badge key={relation}>{relation}</Badge>)}
      </div>
      {typeof result.qualityScore === 'number' && <div className="mt-3"><QualityBar score={result.qualityScore} /></div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-500">Opens in {opensIn.replaceAll('-', ' ')}</span>
        <button
          type="button"
          className="ib-secondary-button min-h-8 px-3 py-1.5 text-xs"
          onClick={onOpen}
          data-testid={`open-search-result-${result.type.toLowerCase().replaceAll(' ', '-')}-${result.id}`}
        >
          Open result
        </button>
      </div>
    </article>
  )
}
