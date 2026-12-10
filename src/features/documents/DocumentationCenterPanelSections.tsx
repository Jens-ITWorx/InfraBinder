import { Badge } from '../../components/panels/StatusBadge'

const documentStatusFilters = ['all', 'generated', 'reviewed', 'approved', 'draft', 'stale']

export function DocumentationPanelHeader({
  title,
  description,
  badge,
  tone = 'blue',
}: {
  title: string
  description: string
  badge: string
  tone?: 'blue' | 'indigo'
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div>
        <h2 className="font-semibold text-slate-950">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      <Badge tone={tone}>{badge}</Badge>
    </div>
  )
}

export function DocumentStatusFilterTabs({
  activeFilter,
  onFilterChange,
}: {
  activeFilter: string
  onFilterChange: (filter: string) => void
}) {
  return (
    <div className="-mx-1 mb-4 flex snap-x gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {documentStatusFilters.map((filter) => (
        <button key={filter} data-testid={`document-filter-${filter}`} className={`shrink-0 snap-start whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium ${activeFilter === filter ? 'border-indigo-300 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-white hover:bg-slate-50'}`} onClick={() => onFilterChange(filter)}>
          {filter.charAt(0).toUpperCase() + filter.slice(1)}
        </button>
      ))}
    </div>
  )
}
