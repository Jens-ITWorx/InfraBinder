import type { KeyboardEvent, Ref } from 'react'
import { ArrowRight, Command, Search, X } from 'lucide-react'
import type { CommandPaletteItem } from '../../lib/commandPalette'
import { commandListId, commandOptionId } from './commandOptions'

export function CommandPaletteSearchInput({
  activeOptionId,
  query,
  workspaceName,
  onQueryChange,
  onKeyDown,
  onClose,
}: {
  activeOptionId?: string
  query: string
  workspaceName: string
  onQueryChange: (query: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  onClose: () => void
}) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
      <Search size={18} className="shrink-0 text-slate-400" />
      <input
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={onKeyDown}
        className="min-w-0 flex-1 bg-transparent text-sm text-slate-950 outline-none"
        placeholder={`Search commands, objects and views in ${workspaceName}...`}
        aria-label="Search commands"
        role="combobox"
        aria-expanded="true"
        aria-controls={commandListId}
        aria-autocomplete="list"
        aria-activedescendant={activeOptionId}
        data-testid="command-palette-input"
      />
      <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Close command palette">
        <X size={18} />
      </button>
    </div>
  )
}

export function CommandPaletteResults({
  listRef,
  grouped,
  items,
  activeIndex,
  onActiveIndexChange,
  onRunItem,
}: {
  listRef: Ref<HTMLDivElement>
  grouped: Record<string, CommandPaletteItem[]>
  items: CommandPaletteItem[]
  activeIndex: number
  onActiveIndexChange: (index: number) => void
  onRunItem: (item: CommandPaletteItem) => void
}) {
  return (
    <div className="min-h-0 overflow-y-auto p-3" ref={listRef}>
      <div id={commandListId} role="listbox" aria-label="Commands">
      {Object.entries(grouped).map(([group, groupItems]) => (
        <div key={group} role="group" aria-label={group} className="mb-4 last:mb-0">
          <div aria-hidden="true" className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</div>
          <div className="space-y-1">
            {groupItems.map((item) => {
              const itemIndex = items.findIndex((candidate) => candidate.id === item.id)
              const active = itemIndex === activeIndex
              return (
                <button
                  key={item.id}
                  id={commandOptionId(itemIndex)}
                  type="button"
                  role="option"
                  aria-selected={active}
                  tabIndex={-1}
                  className={`flex w-full min-w-0 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                    active ? 'ib-command-item-active' : 'text-slate-800 hover:bg-slate-100'
                  }`}
                  onMouseEnter={() => onActiveIndexChange(itemIndex)}
                  onClick={() => onRunItem(item)}
                  data-testid={`command-palette-item-${item.id}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{item.title}</span>
                    <span className={`block truncate text-xs ${active ? 'text-[var(--ib-text-muted)]' : 'text-slate-500'}`}>{item.subtitle}</span>
                  </span>
                  <ArrowRight size={16} className="shrink-0 opacity-70" />
                </button>
              )
            })}
          </div>
        </div>
      ))}
      </div>
      {!items.length && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          No matching command or workspace-scoped object found.
        </div>
      )}
    </div>
  )
}

export function CommandPaletteFooter({ workspaceName }: { workspaceName: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
      <span className="inline-flex items-center gap-1"><Command size={13} /> Ctrl/Cmd+K</span>
      <span>Enter to run</span>
      <span>Esc to close</span>
      <span className="ml-auto truncate">Scope: {workspaceName} only</span>
    </div>
  )
}
