import { useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { DomainMark } from '../domain/DomainMark'
import type { RecordType } from '../domain/domains'
import { PageHeader } from '../panels/PageHeader'
import { Badge } from '../panels/StatusBadge'
import { QualityBar } from '../panels/QualityBar'

export type ObjectListGroup<T> = {
  id: string
  title: string
  description?: string
  items: T[]
}

export function SplitObjectView<T>({
  title,
  description,
  list,
  listGroups,
  listSummary,
  listControls,
  listColumnHeader,
  overview,
  wideList = false,
  emptyListText = 'No records documented yet.',
  selectedId,
  getId,
  renderRow,
  onSelect,
  detail,
  onAdd,
  pageTools,
}: {
  title: string
  description: string
  list: T[]
  listGroups?: ObjectListGroup<T>[]
  listSummary?: string
  listControls?: ReactNode
  listColumnHeader?: ReactNode
  overview?: ReactNode
  wideList?: boolean
  emptyListText?: string
  selectedId?: string
  getId: (item: T) => string
  renderRow: (item: T) => ReactNode
  onSelect: (id: string) => void
  detail: ReactNode
  onAdd?: () => void
  pageTools?: ReactNode
}) {
  const [mobileListOpen, setMobileListOpen] = useState(() => !selectedId)
  const selectItem = (id: string) => {
    onSelect(id)
    setMobileListOpen(false)
  }
  const summary = listSummary ?? `${list.length} records`
  const groups = listGroups?.filter((group) => group.items.length) ?? []
  const renderItems = (items: T[]) => items.map((item) => {
    const id = getId(item)
    return (
      <button key={id} className="block w-full text-left" aria-current={selectedId === id ? 'true' : undefined} onClick={() => selectItem(id)}>
        {renderRow(item)}
      </button>
    )
  })
  const renderListContent = () => {
    if (!list.length) return <div className="p-4 text-sm text-slate-500">{emptyListText}</div>
    if (!groups.length) return renderItems(list)
    return groups.map((group) => (
      <div key={group.id} className="border-b border-slate-100 last:border-b-0">
        {/* Group description moves to the tooltip: one line per group keeps more rows in view. */}
        <div className="ib-group-head" title={group.description || undefined}>
          <span>{group.title}</span>
          <span>{group.items.length}</span>
        </div>
        <div className="divide-y divide-slate-100">{renderItems(group.items)}</div>
      </div>
    ))
  }

  return (
    <section>
      <PageHeader
        title={title}
        description={description}
        action={(onAdd || pageTools) ? (
          <div className="flex flex-wrap items-center gap-2">
            {pageTools}
            {onAdd ? <button className="ib-primary-button" onClick={onAdd}><Plus size={15} /> Add</button> : null}
          </div>
        ) : undefined}
      />
      {overview}
      <div className="ib-master-detail-grid" data-wide-list={wideList ? 'true' : undefined}>
        <div className="rounded-lg border border-slate-200 bg-white xl:hidden">
          <button
            className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-slate-50"
            onClick={() => setMobileListOpen((open) => !open)}
            aria-expanded={mobileListOpen}
          >
              <span>
                <span className="block text-sm font-semibold">{mobileListOpen ? 'Hide records and filters' : 'Show records and filters'}</span>
                <span className="text-xs text-slate-500">{selectedId ? 'Selected detail is shown below' : 'Choose a record to inspect'}</span>
              </span>
            <Badge>{summary}</Badge>
          </button>
          {mobileListOpen && (
            <>
              {listControls && <div className="border-t border-slate-200 p-3">{listControls}</div>}
              <div className="max-h-[420px] divide-y divide-slate-100 overflow-auto border-t border-slate-200">
                {renderListContent()}
              </div>
            </>
          )}
        </div>
        <div className="hidden self-start rounded-lg border border-slate-200 bg-white xl:sticky xl:top-4 xl:block">
          <div className="border-b border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700">{summary}</div>
          {listControls && <div className="border-b border-slate-200 p-3">{listControls}</div>}
          {listColumnHeader && <div className="border-b border-slate-300 bg-slate-50">{listColumnHeader}</div>}
          <div className="max-h-[calc(100vh-11.5rem)] divide-y divide-slate-100 overflow-auto">
            {renderListContent()}
          </div>
        </div>
        {detail}
      </div>
    </section>
  )
}

export function ObjectRow({ title, meta, badge, quality, selected, type }: { title: string; meta: string; badge?: string; quality?: number; selected: boolean; type?: RecordType }) {
  return (
    <div className="ib-row flex gap-3 px-4 py-3" data-selected={selected}>
      {type && <DomainMark type={type} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-slate-900">{title}</div>
            <div className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500">{meta}</div>
          </div>
          {badge && <Badge>{badge}</Badge>}
        </div>
        {typeof quality === 'number' && <div className="mt-2"><QualityBar score={quality} /></div>}
      </div>
    </div>
  )
}
