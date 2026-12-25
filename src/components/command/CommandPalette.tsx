import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { CommandPaletteAction, CommandPaletteItem } from '../../lib/commandPalette'
import { buildCommandPaletteItems, buildRecentCommandItems, recentsForWorkspace } from '../../lib/commandPalette'
import { ModalFrame } from '../dialogs/ModalFrame'
import { CommandPaletteFooter, CommandPaletteResults, CommandPaletteSearchInput } from './CommandPaletteSections'
import { commandOptionId } from './commandOptions'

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
  const items = useMemo(() => {
    const baseItems = buildCommandPaletteItems(data, activeWorkspace.id, query)
    if (query.trim()) return baseItems
    const recentItems = buildRecentCommandItems(baseItems, recentCommandIds, recentsForWorkspace(recentCommandItems, data, activeWorkspace.id))
    return [...recentItems, ...baseItems.filter((item) => !recentItems.some((recent) => recent.id === item.id))]
  }, [data, activeWorkspace.id, query, recentCommandIds, recentCommandItems])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
  }, [open])

  const resultList = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setActiveIndex(0)
    resultList.current?.scrollTo({ top: 0 })
  }, [query])

  if (!open) return null

  const runItem = (item: CommandPaletteItem) => {
    onRunCommand(item.action, item)
    onClose()
  }

  const activeItem = items[activeIndex]
  const grouped = groupBy(items, (item) => item.group)
  const moveTo = (index: number) => {
    setActiveIndex(index)
    document.getElementById(commandOptionId(index))?.scrollIntoView({ block: 'nearest' })
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveTo(Math.max(0, Math.min(activeIndex + 1, items.length - 1)))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveTo(Math.max(activeIndex - 1, 0))
    }
    if (event.key === 'Enter' && activeItem) {
      event.preventDefault()
      runItem(activeItem)
    }
  }

  return (
    <ModalFrame label="Command palette" testId="command-palette" layout="top" initialFocus='[data-testid="command-palette-input"]' onCancel={onClose}>
      <div className="ib-modal-panel mx-auto flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden sm:max-h-[78vh]">
        <CommandPaletteSearchInput activeOptionId={activeItem && commandOptionId(activeIndex)} query={query} workspaceName={activeWorkspace.name} onQueryChange={setQuery} onKeyDown={handleKeyDown} onClose={onClose} />
        <CommandPaletteResults listRef={resultList} grouped={grouped} items={items} activeIndex={activeIndex} onActiveIndexChange={setActiveIndex} onRunItem={runItem} />
        <CommandPaletteFooter workspaceName={activeWorkspace.name} />
      </div>
    </ModalFrame>
  )
}

function groupBy<T>(items: T[], getKey: (item: T) => string) {
  return items.reduce<Record<string, T[]>>((groups, item) => {
    const key = getKey(item)
    groups[key] = groups[key] ? [...groups[key], item] : [item]
    return groups
  }, {})
}
