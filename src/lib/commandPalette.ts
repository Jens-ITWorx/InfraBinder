import type { Attachment } from '../types'
import type { ViewId } from '../types/appContracts'
import type { LocalFirstData } from '../types/dataContracts'
import { focusBelongsToWorkspace, type ObjectFocus } from './objectFocus'
import { searchWorkspace } from './workspaceSearch'
import type { SearchResult } from './workspaceTypes'

/** What the palette remembers in localStorage; the second one holds record names. */
export const commandRecentStorageKeys = ['infrabinder-command-recents', 'infrabinder-command-recent-items'] as const

export type QuickCreateEntity =
  | 'asset'
  | 'capture'
  | 'procedure'
  | 'knownIssue'
  | 'networkObject'
  | 'vendor'

export type CommandPaletteAction =
  | { type: 'set_view'; view: ViewId }
  | { type: 'open_workspace'; workspaceId: string; view: ViewId }
  | { type: 'quick_create'; entity: QuickCreateEntity }
  | { type: 'open_object'; objectType: SearchResult['type']; objectId: string; view: ViewId }
  | { type: 'open_saved_view'; savedViewId: string; view: 'search' }

export type CommandPaletteGroup =
  | 'Recent'
  | 'Navigate'
  | 'Create'
  | 'Open object'
  | 'Workspace'
  | 'Saved views'

export type CommandPaletteItem = {
  id: string
  group: CommandPaletteGroup
  title: string
  subtitle: string
  keywords: string[]
  action: CommandPaletteAction
}

const quickCreateCommands: Array<{
  entity: QuickCreateEntity
  title: string
  subtitle: string
  keywords: string[]
}> = [
  { entity: 'capture', title: 'Quick capture note', subtitle: 'Capture raw documentation input in the active workspace', keywords: ['capture', 'note', 'inbox', 'quick add'] },
  { entity: 'asset', title: 'Create asset', subtitle: 'Add a documented endpoint, printer, server or device', keywords: ['asset', 'device', 'printer', 'laptop'] },
  { entity: 'procedure', title: 'Create procedure', subtitle: 'Document repeatable support or infrastructure steps', keywords: ['procedure', 'runbook', 'steps'] },
  { entity: 'knownIssue', title: 'Create known issue', subtitle: 'Document recurring symptoms, impact and workaround', keywords: ['known issue', 'issue', 'problem', 'workaround'] },
  { entity: 'networkObject', title: 'Create network object', subtitle: 'Add VLAN, subnet, switch, AP, firewall or network note', keywords: ['network', 'vlan', 'subnet', 'switch', 'wifi'] },
  { entity: 'vendor', title: 'Create vendor', subtitle: 'Add vendor support, renewal or contract context', keywords: ['vendor', 'supplier', 'contract', 'renewal'] },
]

const navigationCommands: Array<{
  view: ViewId
  label: string
  group: string
  global?: true
}> = [
  { view: 'workspaces', label: 'Workspaces', group: 'Main', global: true },
  { view: 'dashboard', label: 'Dashboard', group: 'Main' },
  { view: 'search', label: 'Search', group: 'Main' },
  { view: 'field-mode', label: 'Field Mode', group: 'Main' },
  { view: 'assets', label: 'Assets', group: 'Objects' },
  { view: 'users', label: 'Users', group: 'Objects' },
  { view: 'sites', label: 'Sites & Locations', group: 'Objects' },
  { view: 'network', label: 'Network', group: 'Objects' },
  { view: 'services', label: 'Services', group: 'Objects' },
  { view: 'procedures', label: 'Procedures', group: 'Objects' },
  { view: 'known-issues', label: 'Known Issues', group: 'Objects' },
  { view: 'vendors-renewals', label: 'Vendors & Renewals', group: 'Objects' },
  { view: 'missing-info', label: 'Missing Info', group: 'Documents' },
  { view: 'assistant', label: 'Local Assistant', group: 'Documents' },
  { view: 'doc-generator', label: 'Document Generator', group: 'Documents' },
  { view: 'pack-builder', label: 'Pack Builder', group: 'Documents' },
  { view: 'documentation-center', label: 'Documentation Center', group: 'Documents' },
  { view: 'global-templates', label: 'Template Library', group: 'Documents', global: true },
  { view: 'capture-inbox', label: 'Capture Inbox', group: 'Documents', global: true },
  { view: 'archive-center', label: 'Archived Items', group: 'Documents', global: true },
  { view: 'settings', label: 'Settings', group: 'Documents', global: true },
  { view: 'import-export', label: 'Import / Export', group: 'Documents', global: true },
]

export function buildCommandPaletteItems(data: LocalFirstData, activeWorkspaceId: string, query: string): CommandPaletteItem[] {
  const workspace = data.workspaces.find((item) => item.id === activeWorkspaceId)
  const navigationItems: CommandPaletteItem[] = navigationCommands.map((item) => ({
      id: `view-${item.view}`,
      group: 'Navigate' as const,
      title: `Open ${item.label}`,
      subtitle: item.global
        ? 'Global local app view'
        : `Scoped to ${workspace?.name ?? 'the active workspace'}`,
      keywords: [item.label, item.view, item.group],
      action: { type: 'set_view' as const, view: item.view },
    }))

  const createItems: CommandPaletteItem[] = quickCreateCommands.map((command) => ({
    id: `create-${command.entity}`,
    group: 'Create',
    title: command.title,
    subtitle: command.subtitle,
    keywords: command.keywords,
    action: { type: 'quick_create', entity: command.entity },
  }))

  const workspaceItems: CommandPaletteItem[] = data.workspaces
    .filter((item) => !item.archivedAt)
    .map((item) => ({
      id: `workspace-${item.id}`,
      group: 'Workspace' as const,
      title: `Switch workspace: ${item.name}`,
      subtitle: `${item.type} workspace · data remains isolated`,
      keywords: [item.name, item.type, item.description, 'workspace', 'switch'],
      action: { type: 'open_workspace' as const, workspaceId: item.id, view: 'dashboard' as const },
    }))

  const savedViewItems: CommandPaletteItem[] = data.savedViews
    .filter((view) => view.workspaceId === activeWorkspaceId && !view.archivedAt)
    .map((view) => ({
      id: `saved-view-${view.id}`,
      group: 'Saved views' as const,
      title: `Open saved view: ${view.name}`,
      subtitle: view.description || `Saved search filters for ${workspace?.name ?? 'the active workspace'}`,
      keywords: [view.name, view.description, view.filters.query ?? '', ...(view.filters.objectTypes ?? []), ...(view.filters.tagIds ?? [])],
      action: { type: 'open_saved_view' as const, savedViewId: view.id, view: 'search' as const },
    }))

  const searchItems: CommandPaletteItem[] = query.trim()
    ? searchWorkspace(data, activeWorkspaceId, query).slice(0, 12).map((result) => ({
      id: `object-${result.type}-${result.id}`,
      group: 'Open object' as const,
      title: result.title,
      subtitle: `${result.type} · ${result.context}`,
      keywords: [result.title, result.type, result.context, ...result.relations],
      action: { type: 'open_object' as const, ...openTarget(data, { objectType: result.type, objectId: result.id }) },
    }))
    : []

  const commands = [...navigationItems, ...createItems, ...savedViewItems, ...workspaceItems]
  // Search already matched on fields the palette does not show, such as a serial number.
  return query.trim() ? [...searchItems, ...filterCommandItems(commands, query)].slice(0, 30) : commands
}

/** An attachment has no page of its own, so it opens on the record that carries it. */
export function openTarget(data: LocalFirstData, focus: ObjectFocus): ObjectFocus & { view: ViewId } {
  const attachment = focus.objectType === 'Attachment' ? data.attachments.find((item) => item.id === focus.objectId) : undefined
  const objectType = attachment && attachmentOwnerTypes[attachment.linkedObjectType]
  if (attachment?.linkedObjectType === 'workspace') return { ...focus, view: 'dashboard' }
  return attachment && objectType
    ? { objectType, objectId: attachment.linkedObjectId, view: commandTargetView(objectType) }
    : { ...focus, view: commandTargetView(focus.objectType) }
}

/** Archived records are absent from their module; the archive is where they can be seen and restored. */
export function openResultTarget(data: LocalFirstData, result: Pick<SearchResult, 'id' | 'type'> & { archived?: boolean }): ObjectFocus & { view: ViewId } {
  const focus = { objectType: result.type, objectId: result.id }
  return result.archived ? { ...focus, view: 'archive-center' } : openTarget(data, focus)
}

const attachmentOwnerTypes: Partial<Record<Attachment['linkedObjectType'], SearchResult['type']>> = {
  site: 'Site',
  location: 'Location',
  asset: 'Asset',
  user: 'User',
  service: 'Service',
  procedure: 'Procedure',
  knownIssue: 'Known Issue',
  captureNote: 'Capture Note',
  document: 'Document',
  vendor: 'Vendor',
  license: 'License',
  contract: 'Contract',
  networkObject: 'Network',
  rack: 'Rack',
}

export function commandTargetView(type: SearchResult['type']): ViewId {
  const map: Partial<Record<SearchResult['type'], ViewId>> = {
    Asset: 'assets',
    User: 'users',
    Service: 'services',
    Procedure: 'procedures',
    'Command Snippet': 'procedures',
    'Known Issue': 'known-issues',
    Site: 'sites',
    Location: 'sites',
    Vendor: 'vendors-renewals',
    License: 'vendors-renewals',
    Contract: 'vendors-renewals',
    Network: 'network',
    Rack: 'network',
    'Capture Note': 'capture-inbox',
    Document: 'documentation-center',
    Attachment: 'search',
  }
  return map[type] ?? 'search'
}

export function mergeRecentCommandIds(current: string[], nextId: string, limit = 6) {
  return [nextId, ...current.filter((id) => id !== nextId)].slice(0, limit)
}

/** Recents outlive a workspace switch; titles of another client must not. */
export function recentsForWorkspace(recents: CommandPaletteItem[], data: LocalFirstData, workspaceId: string) {
  return recents.filter(({ action }) => action.type === 'open_object' && focusBelongsToWorkspace(data, workspaceId, action))
}

export function buildRecentCommandItems(items: CommandPaletteItem[], recentIds: string[], snapshots: CommandPaletteItem[] = []): CommandPaletteItem[] {
  return recentIds
    .map((id) => items.find((item) => item.id === id) ?? snapshots.find((item) => item.id === id))
    .filter((item): item is CommandPaletteItem => Boolean(item))
    .map((item) => ({
      ...item,
      group: 'Recent' as const,
    }))
}

function filterCommandItems(items: CommandPaletteItem[], query: string) {
  const tokens = query.toLowerCase().split(/\s+/).map((token) => token.trim()).filter(Boolean)
  if (!tokens.length) return items
  return items.filter((item) => {
    const haystack = [item.title, item.subtitle, ...item.keywords].join(' ').toLowerCase()
    return tokens.every((token) => haystack.includes(token))
  })
}
