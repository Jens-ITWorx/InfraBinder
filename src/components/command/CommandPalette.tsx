import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { CommandPaletteAction, CommandPaletteItem } from '../../lib/commandPalette'
import { buildCommandPaletteItems, buildRecentCommandItems } from '../../lib/commandPalette'
import { CommandPaletteFooter, CommandPaletteResults, CommandPaletteSearchInput } from './CommandPaletteSections'

type CommandPaletteProps = {
  open: boolean
  data: LocalFirstData
  activeWorkspace: Workspace
  recentCommandIds: string[]
  recentCommandItems: CommandPaletteItem[]
  onClose: () => void
  onRunCommand: (action: CommandPaletteAction, item: CommandPaletteItem) => void
}

export function CommandPalette({
  open,
  data,
  activeWorkspace,
  recentCommandIds,
  recentCommandItems,
  onClose,
  onRunCommand,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const items = useMemo(() => {
    const baseItems = buildCommandPaletteItems(data, activeWorkspace.id, query)
    if (query.trim()) return baseItems
    const recentItems = buildRecentCommandItems(baseItems, recentCommandIds, recentCommandItems)
    return [...recentItems, ...baseItems.filter((item) => !recentItems.some((recent) => recent.id === item.id))]
  }, [data, activeWorkspace.id, query, recentCommandIds, recentCommandItems])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  if (!open) return null

  const runItem = (item: CommandPaletteItem) => {
    onRunCommand(item.action, item)
    onClose()
  }

  const activeItem = items[activeIndex]
  const grouped = groupBy(items, (item) => item.group)
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, items.length - 1))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    }
    if (event.key === 'Enter' && activeItem) {
      event.preventDefault()
      runItem(activeItem)
    }
  }

  return (
    <div className="ib-modal-backdrop fixed inset-0 z-[90] px-3 py-4 sm:py-16" role="dialog" aria-modal="true" aria-label="Command palette" data-testid="command-palette">
      <div className="ib-modal-panel mx-auto flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden sm:max-h-[78vh]">
        <CommandPaletteSearchInput inputRef={inputRef} query={query} workspaceName={activeWorkspace.name} onQueryChange={setQuery} onKeyDown={handleKeyDown} onClose={onClose} />
        <CommandPaletteResults grouped={grouped} items={items} activeIndex={activeIndex} onActiveIndexChange={setActiveIndex} onRunItem={runItem} />
        <CommandPaletteFooter workspaceName={activeWorkspace.name} />
      </div>
    </div>
  )
}

function groupBy<T>(items: T[], getKey: (item: T) => string) {
  return items.reduce<Record<string, T[]>>((groups, item) => {
    const key = getKey(item)
    groups[key] = groups[key] ? [...groups[key], item] : [item]
    return groups
  }, {})
}
