import { useEffect, useState } from 'react'
import { Menu, ChevronDown, ChevronRight, Plus } from 'lucide-react'
import type { ViewId } from '../types/appContracts'
import { mobileNavItems, navGroups, type NavigationItem } from './navigation'
import { domainForView } from '../components/domain/domains'
import { attentionCountsByView, type AttentionModel } from '../lib/attention'

export function Navigation({ view, setView, hasWorkspace, attention = null, showAll = false }: { view: ViewId; setView: (view: ViewId) => void; hasWorkspace: boolean; attention?: AttentionModel | null; /** The icon-only rail has no group toggles, so every item stays reachable. */ showAll?: boolean }) {
  const activeGroup = navGroups.find((group) => group.items.some((item) => item.id === view))?.label
  const [openGroups, setOpenGroups] = useState(() => new Set([...navGroups.filter((group) => !group.collapsed).map((group) => group.label), activeGroup]))
  const counts = attentionCountsByView(attention)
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
    <div className="pb-4">
      {navGroups.map((group) => {
        const activeInGroup = group.items.some((item) => item.id === view)
        const open = showAll || openGroups.has(group.label)
        return (
          <nav key={group.label} aria-label={group.label} className="ib-rail-group">
            <button
              type="button"
              className="ib-rail-group-toggle"
              data-active={activeInGroup}
              onClick={() => toggleGroup(group.label)}
              aria-expanded={open}
              aria-label={group.label}
              title={group.label}
            >
              <span className="flex-1 truncate">{group.label}</span>
              {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
            {open && <div className="mt-0.5 space-y-px">
              {group.items.map((item) => {
                const Icon = item.icon
                const disabled = !item.global && !hasWorkspace
                const active = view === item.id
                const count = counts[item.id]
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`nav-${item.id}`}
                    data-domain={domainForView(item.id)}
                    disabled={disabled}
                    onClick={() => setView(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className="ib-rail-link"
                    title={count ? `${item.label} · ${count} open` : item.label}
                    aria-description={count ? `${count} open findings` : undefined}
                  >
                    <Icon size={16} strokeWidth={1.7} />
                    <span className="ib-rail-label min-w-0 truncate">{item.label}</span>
                    {count ? <span className="ib-rail-count" aria-hidden="true">{count}</span> : null}
                  </button>
                )
              })}
            </div>}
          </nav>
        )
      })}
    </div>
  )
}

export function MobileNav({ view, setView, onAdd, onMore }: { view: ViewId; setView: (view: ViewId) => void; onAdd: () => void; onMore: () => void }) {
  return (
    <nav aria-label="Quick navigation" className="ib-mobile-nav safe-bottom fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 px-1.5 pt-1.5 backdrop-blur lg:hidden">
      {mobileNavItems.slice(0, 2).map((item) => <MobileNavButton key={item.id} item={item} active={view === item.id} setView={setView} />)}
      <button type="button" className="ib-mobile-add min-w-0 flex flex-col items-center gap-1 rounded-lg px-1 py-1 text-xs font-medium active:scale-[0.98]" onClick={onAdd}>
        <span className="grid h-8 w-8 place-items-center rounded-sm"><Plus size={18} /></span>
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
