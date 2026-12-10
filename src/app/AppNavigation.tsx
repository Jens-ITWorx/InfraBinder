import { useEffect, useState } from 'react'
import { Layers3, Menu, ChevronDown, ChevronRight, Plus } from 'lucide-react'
import type { Workspace } from '../types'
import type { ViewId } from '../types/appContracts'
import { mobileNavItems, navGroups, type NavigationItem } from './navigation'

export function WorkspaceScope({ workspace }: { workspace: Workspace }) {
  return (
    <div className="mt-5 rounded-md border border-white/10 bg-[#1e1f27]/80 p-3">
      <div className="ib-metadata text-xs font-medium uppercase tracking-[0.08em] text-[#aaa9b7]">Current workspace</div>
      <div className="mt-1 flex min-w-0 items-center gap-2">
        <Layers3 size={15} className="shrink-0 text-indigo-300" />
        <span className="truncate text-sm font-medium text-white">{workspace.name}</span>
      </div>
    </div>
  )
}

export function Navigation({ view, setView, hasWorkspace }: { view: ViewId; setView: (view: ViewId) => void; hasWorkspace: boolean }) {
  const activeGroup = navGroups.find((group) => group.items.some((item) => item.id === view))?.label
  const [openGroups, setOpenGroups] = useState(() => new Set([navGroups[0].label, activeGroup]))
  useEffect(() => {
    if (activeGroup) setOpenGroups((current) => current.has(activeGroup) ? current : new Set([...current, activeGroup]))
  }, [activeGroup])
  const toggleGroup = (label: string) => {
    setOpenGroups((current) => {
      const next = new Set(current)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }
  return (
    <div className="space-y-3 pb-4">
      {navGroups.map((group) => (
        <nav key={group.label} aria-label={group.label}>
          {(() => {
            const activeInGroup = group.items.some((item) => item.id === view)
            const open = openGroups.has(group.label)
            return (
              <>
                <button
                  type="button"
                  className={`mb-1 flex min-h-9 w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs font-semibold tracking-[0.025em] hover:bg-white/5 ${activeInGroup ? 'text-[#c9c5ff]' : 'text-[#aaa9b7] hover:text-white'}`}
                  onClick={() => toggleGroup(group.label)}
                  aria-expanded={open}
                >
                  <span>{group.label}</span>
                  {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </button>
                {open && <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const disabled = !item.global && !hasWorkspace
                    const active = view === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`nav-${item.id}`}
                        disabled={disabled}
                        onClick={() => setView(item.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`group flex w-full items-center gap-2.5 rounded-md px-2.5 py-[0.42rem] text-[12.5px] font-medium transition ${
                          active
                            ? 'bg-[#5147e5] text-white shadow-[0_5px_16px_rgba(37,28,145,0.22),inset_0_0_0_1px_rgba(255,255,255,0.08)]'
                            : disabled
                              ? 'cursor-not-allowed text-[#5e5f6b]'
                              : 'text-[#d1d1d9] hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <Icon size={15} strokeWidth={1.8} className={`shrink-0 ${active ? 'text-white' : 'text-[#aaa9b7] group-hover:text-white'}`} />
                        <span className="min-w-0 truncate">{item.label}</span>
                      </button>
                    )
                  })}
                </div>}
              </>
            )
          })()}
        </nav>
      ))}
    </div>
  )
}

export function MobileNav({ view, setView, onAdd, onMore }: { view: ViewId; setView: (view: ViewId) => void; onAdd: () => void; onMore: () => void }) {
  return (
    <nav aria-label="Quick navigation" className="ib-mobile-nav safe-bottom fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 px-1.5 pt-1.5 backdrop-blur lg:hidden">
      {mobileNavItems.slice(0, 2).map((item) => <MobileNavButton key={item.id} item={item} active={view === item.id} setView={setView} />)}
      <button type="button" className="ib-mobile-add min-w-0 flex flex-col items-center gap-1 rounded-lg px-1 py-1 text-xs font-medium active:scale-[0.98]" onClick={onAdd}>
        <span className="grid h-8 w-8 place-items-center rounded-md bg-[#4f46e5] text-white shadow-sm"><Plus size={18} /></span>
        <span className="max-w-full truncate">Add</span>
      </button>
      {mobileNavItems.slice(2).map((item) => <MobileNavButton key={item.id} item={item} active={view === item.id} setView={setView} onMore={onMore} />)}
    </nav>
  )
}

function MobileNavButton({ item, active, setView, onMore }: { item: NavigationItem; active: boolean; setView: (view: ViewId) => void; onMore?: () => void }) {
  const isMore = item.label === 'More'
  const Icon = isMore ? Menu : item.icon
  const testId = isMore ? 'mobile-nav-more' : `mobile-nav-${item.id}`
  return (
    <button type="button" data-testid={testId} aria-current={active && !isMore ? 'page' : undefined} aria-haspopup={isMore ? 'dialog' : undefined} className={`ib-mobile-nav-button min-w-0 flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-xs font-medium active:scale-[0.98] ${active && !isMore ? 'is-active' : ''}`} onClick={() => isMore && onMore ? onMore() : setView(item.id)}>
      <Icon size={18} />
      <span className="max-w-full truncate">{item.label}</span>
    </button>
  )
}
