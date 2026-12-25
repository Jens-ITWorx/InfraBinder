import { useEffect, useState } from 'react'
import type { ViewId } from '../types/appContracts'
import { commandRecentStorageKeys, mergeRecentCommandIds, type CommandPaletteAction, type CommandPaletteItem } from '../lib/commandPalette'
import type { ObjectFocus } from '../lib/objectFocus'
import { scopedStorageName } from '../lib/browserStorageScope'

const [commandRecentsStorageKey, commandRecentItemsStorageKey] = commandRecentStorageKeys

export function useCommandPaletteWorkflow({
  setView,
  openWorkspace,
  setObjectFocus,
  setActiveSavedViewId,
  setTransientStatus,
  quickCreate,
}: {
  setView: (view: ViewId) => void
  openWorkspace: (workspaceId: string, view?: ViewId) => void
  setObjectFocus: (focus: ObjectFocus | null) => void
  setActiveSavedViewId: (savedViewId: string | null) => void
  setTransientStatus: (message: string) => void
  quickCreate: Record<Extract<CommandPaletteAction, { type: 'quick_create' }>['entity'], () => void>
}) {
  const [open, setOpen] = useState(false)
  const [recentCommandIds, setRecentCommandIds] = useState<string[]>(() => loadRecentCommandIds())
  const [recentCommandItems, setRecentCommandItems] = useState<CommandPaletteItem[]>(() => loadRecentCommandItems())

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
      if (isEditableTarget(event.target)) return
      event.preventDefault()
      // A command would act on the page behind the dialog and replace an editor that is in use.
      if (document.querySelector('dialog[open]')) return
      setOpen(true)
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  const runCommand = (action: CommandPaletteAction, item: CommandPaletteItem) => {
    setRecentCommandIds((current) => {
      const next = mergeRecentCommandIds(current, item.id)
      localStorage.setItem(scopedStorageName(commandRecentsStorageKey), JSON.stringify(next))
      return next
    })
    setRecentCommandItems((current) => {
      const next = [item, ...current.filter((recent) => recent.id !== item.id)].slice(0, 6)
      localStorage.setItem(scopedStorageName(commandRecentItemsStorageKey), JSON.stringify(next))
      return next
    })
    if (action.type === 'set_view') {
      setObjectFocus(null)
      setView(action.view)
      setTransientStatus(`${item.title} opened`)
      return
    }
    if (action.type === 'open_workspace') {
      setObjectFocus(null)
      openWorkspace(action.workspaceId, action.view)
      setTransientStatus(`${item.title.replace('Switch workspace: ', '')} opened`)
      return
    }
    if (action.type === 'open_saved_view') {
      setObjectFocus(null)
      setActiveSavedViewId(action.savedViewId)
      setView(action.view)
      setTransientStatus(`${item.title.replace('Open saved view: ', '')} applied`)
      return
    }
    if (action.type === 'open_object') {
      setObjectFocus({ objectType: action.objectType, objectId: action.objectId })
      setView(action.view)
      setTransientStatus(`${item.title} opened in ${action.view.replaceAll('-', ' ')}`)
      return
    }

    quickCreate[action.entity]()
    setTransientStatus(`${item.title} opened`)
  }

  return {
    open,
    setOpen,
    recentCommandIds,
    recentCommandItems,
    runCommand,
  }
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  const tagName = target.tagName.toLowerCase()
  return target.isContentEditable || tagName === 'input' || tagName === 'textarea' || tagName === 'select'
}

function loadRecentCommandIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(scopedStorageName(commandRecentsStorageKey)) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 6) : []
  } catch {
    return []
  }
}

function loadRecentCommandItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(scopedStorageName(commandRecentItemsStorageKey)) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isCommandPaletteItem).slice(0, 6) : []
  } catch {
    return []
  }
}

function isCommandPaletteItem(item: unknown): item is CommandPaletteItem {
  return Boolean(item && typeof item === 'object' && 'id' in item && 'title' in item && 'action' in item)
}
