import { useState, type ReactNode } from 'react'
import { Plus, SlidersHorizontal } from 'lucide-react'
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
      <button key={id} className={`block w-full text-left transition ${selectedId === id ? 'bg-indigo-50/80' : 'hover:bg-[#f8f6fc]'}`} onClick={() => selectItem(id)}>
        {renderRow(item)}
      </button>
    )
  })
  const renderListContent = () => {
    if (!list.length) return <div className="p-4 text-sm text-slate-500">{emptyListText}</div>
    if (!groups.length) return renderItems(list)
    return groups.map((group) => (
      <div key={group.id} className="border-b border-[#eeecf3] last:border-b-0">
        <div className="bg-[#f4f2fd] px-4 py-2">
          <div className="flex items-center justify-between gap-3">
            <span className="ib-metadata text-xs font-medium uppercase tracking-[0.06em] text-[#696878]">{group.title}</span>
            <Badge>{group.items.length}</Badge>
          </div>
          {group.description && <p className="mt-1 text-xs leading-5 text-[#777587]">{group.description}</p>}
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
            {onAdd ? <button className="inline-flex items-center gap-2 rounded-md bg-[#4f37e8] px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#3525cd]" onClick={onAdd}><Plus size={15} /> Add</button> : null}
          </div>
        ) : undefined}
      />
      {overview}
      <div className="ib-master-detail-grid" data-wide-list={wideList ? 'true' : undefined}>
        <div className="rounded-lg border border-[#dedce8] bg-white shadow-[0_1px_2px_rgba(26,27,34,0.04)] xl:hidden">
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
        <div className="hidden self-start rounded-lg border border-[#dedce8] bg-white shadow-[0_1px_2px_rgba(26,27,34,0.04)] xl:sticky xl:top-4 xl:block">
          <div className="flex items-center justify-between border-b border-[#e4e2eb] bg-white p-3">
            <span className="text-sm font-semibold">{summary}</span>
            <span className="grid h-8 w-8 place-items-center rounded-md text-[#777587]" title="List controls"><SlidersHorizontal size={16} /></span>
          </div>
          {listControls && <div className="border-b border-[#e4e2eb] p-3">{listControls}</div>}
          {listColumnHeader && <div className="border-b border-[#c7c4d8] bg-[#f4f2fd]">{listColumnHeader}</div>}
          <div className="max-h-[calc(100vh-11.5rem)] divide-y divide-[#eeecf3] overflow-auto">
            {renderListContent()}
          </div>
        </div>
        {detail}
      </div>
    </section>
  )
}

export function ObjectRow({ title, meta, badge, quality, selected }: { title: string; meta: string; badge: string; quality?: number; selected: boolean }) {
  return (
    <div className={`p-3.5 ${selected ? 'border-l-2 border-[#4f46e5] bg-indigo-50/70' : 'border-l-2 border-transparent'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-[#272832]">{title}</div>
          <div className="mt-1 line-clamp-2 text-xs leading-5 text-[#777587]">{meta}</div>
        </div>
        <Badge>{badge}</Badge>
      </div>
      {typeof quality === 'number' && <div className="mt-3"><QualityBar score={quality} /></div>}
    </div>
  )
}
