import type React from 'react'
import { Copy } from 'lucide-react'
import { EmptyState } from '../../components/panels/EmptyState'

export function LookupColumn({
  title,
  icon,
  empty,
  items,
  onOpenModule,
}: {
  title: string
  icon: React.ReactNode
  empty: string
  items: Array<{ id: string; title: string; meta: string; selected: boolean; onSelect: () => void; onCopy: () => void }>
  onOpenModule: () => void
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">{icon}{title}</div>
        <button className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100" onClick={onOpenModule}>Open module</button>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <article key={item.id} className={`rounded-lg border p-3 ${item.selected ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 bg-white'}`}>
            <button className="block w-full text-left" onClick={item.onSelect}>
              <div className="text-sm font-semibold text-slate-950">{item.title}</div>
              <div className="mt-1 text-xs text-slate-500">{item.meta || 'No field metadata yet'}</div>
            </button>
            <button className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={item.onCopy}>
              <Copy size={13} /> Copy Markdown
            </button>
          </article>
        ))}
        {!items.length && <EmptyState text={empty} />}
      </div>
    </div>
  )
}
