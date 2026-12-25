import { useId, useState } from 'react'
import { X } from 'lucide-react'
import { FieldMessage } from './FormFieldInputs'

export function RelationSelector({ label, selectedIds, options, emptyText, onChange }: { label: string; selectedIds: string[]; options: { id: string; label: string; meta?: string }[]; emptyText: string; onChange: (ids: string[]) => void }) {
  const queryId = useId()
  const selectId = useId()
  const [pendingId, setPendingId] = useState('')
  const [query, setQuery] = useState('')
  const selected = selectedIds.map((id) => options.find((option) => option.id === id)).filter(Boolean) as { id: string; label: string; meta?: string }[]
  const available = options.filter((option) => !selectedIds.includes(option.id))
  const normalizedQuery = query.trim().toLowerCase()
  const filteredAvailable = available.filter((option) =>
    !normalizedQuery
    || option.label.toLowerCase().includes(normalizedQuery)
    || option.meta?.toLowerCase().includes(normalizedQuery),
  )
  const add = (id: string) => {
    if (!id) return
    onChange([...selectedIds, id])
    setPendingId('')
    setQuery('')
  }
  return (
    <div className="mt-4">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <div className="text-xs font-medium text-slate-500">{selected.length} selected - {available.length} available</div>
      </div>
      <div className="flex flex-wrap gap-2">
        {selected.map((item) => (
          <span key={item.id} className="inline-flex max-w-full items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-800">
            <span className="truncate">{item.label}</span>
            <button type="button" onClick={() => onChange(selectedIds.filter((id) => id !== item.id))} aria-label={`Remove ${item.label}`}>
              <X size={12} />
            </button>
          </span>
        ))}
        {!selected.length && <span className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">{emptyText}</span>}
      </div>
      {/* A relation that was picked but not added yet counts once the user moves on. */}
      <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_auto]" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) add(pendingId) }}>
        <label className="sr-only" htmlFor={queryId}>{label} filter</label>
        <input
          id={queryId}
          className="input min-w-0"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            if (normalizedQuery && filteredAvailable.length === 1) add(filteredAvailable[0].id)
          }}
          placeholder="Filter relations..."
        />
        <label className="sr-only" htmlFor={selectId}>{label} relation</label>
        <select id={selectId} className="input min-w-0 flex-1" value={pendingId} onChange={(event) => setPendingId(event.target.value)}>
          <option value="">Add relation...</option>
          {filteredAvailable.map((option) => <option key={option.id} value={option.id}>{option.label}{option.meta ? ` - ${option.meta}` : ''}</option>)}
        </select>
        <button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40" disabled={!pendingId} onClick={() => add(pendingId)}>Add</button>
      </div>
      {Boolean(query.trim()) && !filteredAvailable.length && (
        <div className="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          No relations match this filter inside the active workspace.
        </div>
      )}
    </div>
  )
}

export function ListEditor({ label, items, onChange, placeholder, error, numbered = false }: { label: string; items: string[]; onChange: (items: string[]) => void; placeholder: string; error?: string; numbered?: boolean }) {
  const inputId = useId()
  const messageId = `${inputId}-message`
  const [draft, setDraft] = useState('')
  const add = () => {
    const trimmed = draft.trim()
    if (!trimmed) return
    onChange([...items, trimmed])
    setDraft('')
  }
  return (
    <div className="mt-4">
      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={`${item}-${index}`} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
            <span className="mt-0.5 text-xs font-semibold text-slate-400">{numbered ? `${index + 1}.` : '-'}</span>
            <span className="min-w-0 flex-1 text-sm text-slate-700">{item}</span>
            <button type="button" className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600" onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove ${item}`}>
              <X size={14} />
            </button>
          </div>
        ))}
        {!items.length && <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-500">No items yet.</div>}
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={inputId}>{label}</label>
        <input id={inputId} className="input min-w-0 flex-1" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={add} onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); add() } }} placeholder={placeholder} aria-invalid={Boolean(error)} aria-describedby={error ? messageId : undefined} />
        <button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100" onClick={add}>Add</button>
      </div>
      <FieldMessage id={messageId} error={error} />
    </div>
  )
}
