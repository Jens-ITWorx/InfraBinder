import type React from 'react'
import { Copy } from 'lucide-react'
import { EmptyState } from '../../components/panels/EmptyState'

export function LookupColumn({
  title,
  icon,
  empty,
  items,
  total,
  onShowAll,
  onOpenModule,
}: {
  title: string
  icon: React.ReactNode
  empty: string
  items: Array<{ id: string; title: string; meta: string; selected: boolean; onSelect: () => void; onCopy: () => void }>
  total: number
  onShowAll: () => void
  onOpenModule?: () => void
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">{icon}{title}</div>
        {onOpenModule && <button className="ib-secondary-button min-h-11" onClick={onOpenModule}>Open module</button>}
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <article key={item.id} className={`rounded-lg border p-3 ${item.selected ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 bg-white'}`}>
            <button className="block min-h-11 w-full text-left" aria-pressed={item.selected} onClick={item.onSelect}>
              <div className="text-sm font-semibold text-slate-950">{item.title}</div>
              <div className="mt-1 text-sm text-slate-500">{item.meta || 'No field metadata yet'}</div>
            </button>
            <button className="ib-secondary-button mt-2 min-h-11" onClick={item.onCopy}>
              <Copy size={13} /> Copy Markdown
            </button>
          </article>
        ))}
        {!items.length && <EmptyState text={empty} />}
        {total > items.length && <button className="ib-secondary-button min-h-11 w-full" onClick={onShowAll}>Showing {items.length} of {total}. Show all</button>}
      </div>
    </div>
  )
}
