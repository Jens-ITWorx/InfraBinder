import type { ViewId } from '../types/appContracts'
import type { ObjectFocus } from '../lib/objectFocus'
import { scopedStorageName } from '../lib/browserStorageScope'

const VIEW_IDS = new Set<ViewId>([
  'workspaces', 'dashboard', 'field-mode', 'search', 'assets', 'users', 'sites', 'network',
  'services', 'procedures', 'known-issues', 'vendors-renewals', 'missing-info', 'assistant',
  'doc-generator', 'pack-builder', 'documentation-center', 'global-templates', 'capture-inbox',
  'archive-center', 'settings', 'import-export', 'profile', 'not-found',
])

const GLOBAL_VIEWS = new Set<ViewId>(['workspaces', 'global-templates', 'capture-inbox', 'archive-center', 'settings', 'import-export', 'profile'])

export function isGlobalView(view: ViewId): boolean {
  return GLOBAL_VIEWS.has(view)
}

export type AppRoute = { workspaceId: string; view: ViewId }

const lastWorkspaceKey = 'infrabinder-last-workspace'

export function rememberWorkspace(workspaceId: string) {
  try {
    localStorage.setItem(scopedStorageName(lastWorkspaceKey), workspaceId)
  } catch {
    // Pages outside a workspace then open with the first one.
  }
}

/** Global pages do not name a workspace; they continue with the one used last. */
function lastWorkspace() {
  try {
    return localStorage.getItem(scopedStorageName(lastWorkspaceKey)) ?? ''
  } catch {
    return ''
  }
}

export function parseAppRoute(pathname: string): AppRoute {
  let parts: string[]
  try {
    parts = pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return { workspaceId: lastWorkspace(), view: 'not-found' }
  }
  if (parts[0] === 'w' && parts[1]) {
    const view = parts[2] as ViewId
    return { workspaceId: parts[1], view: VIEW_IDS.has(view) && !GLOBAL_VIEWS.has(view) ? view : 'dashboard' }
  }
  const view = parts[0] as ViewId
  if (!parts.length) return { workspaceId: lastWorkspace(), view: 'workspaces' }
  return { workspaceId: lastWorkspace(), view: VIEW_IDS.has(view) && GLOBAL_VIEWS.has(view) ? view : 'not-found' }
}

export function buildAppPath(workspaceId: string, view: ViewId): string {
  if (view === 'not-found') return window.location.pathname
  return isGlobalView(view) ? `/${view}` : `/w/${encodeURIComponent(workspaceId)}/${view}`
}

export function parseObjectFocus(search: string): ObjectFocus | null {
  const params = new URLSearchParams(search)
  const objectType = params.get('type')
  const objectId = params.get('object')
  if (!objectType || !objectId || objectType.length > 40 || objectId.length > 160) return null
  return { objectType: objectType as ObjectFocus['objectType'], objectId }
}

export function applyObjectFocusToUrl(focus: ObjectFocus | null): void {
  const url = new URL(window.location.href)
  if (focus) {
    url.searchParams.set('type', focus.objectType)
    url.searchParams.set('object', focus.objectId)
  } else {
    url.searchParams.delete('type')
    url.searchParams.delete('object')
  }
  if (url.href !== window.location.href) window.history.replaceState({}, '', url)
}
