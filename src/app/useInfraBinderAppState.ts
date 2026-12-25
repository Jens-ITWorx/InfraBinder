import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fadePageIn } from '../theme/theme'
import type { Workspace } from '../types'
import { appendAuditEvent, type AuditEventInput } from '../lib/lifecycle'
import { createRepository, type LocalFirstData } from '../lib/repository'
import { currentBrowserStorageScope, scopedStorageName } from '../lib/browserStorageScope'
import { loadImportSnapshots, updateImportSnapshots } from '../lib/importSnapshotStore'
import type { ImportRollbackSnapshot } from '../lib/importSnapshots'
import { createLocalStoreSession } from '../lib/localStoreSession'
import { clearRestrictedWorkspace } from '../lib/restrictedWorkspace'
import { HOMELAB_WORKSPACE_ID } from '../lib/restrictedWorkspaceId'
import { hasWorkspaceData, purgeWorkspaceData } from '../lib/workspaceInjection'
import { useAuth } from '../auth/useAuth'
import { fetchHomelabDataset } from '../auth/authClient'
import {
  loadAppSettings,
  normalizeAppSettings,
  saveAppSettings,
  SETTINGS_STORAGE_KEY,
  type AppSettings,
} from '../lib/settings'
import { migrateInlineAttachmentBlobs } from '../lib/attachmentBlobStore'
import type { ScopedWorkspaceData, ViewId } from '../types/appContracts'
import { buildScopedWorkspaceData } from '../lib/workspaceScope'
import { buildAppPath, isGlobalView, parseAppRoute, rememberWorkspace } from './routes'
import { useTransientText } from '../lib/transientText'

type InfraState = LocalFirstData

const fallbackWorkspace: Workspace = {
  id: 'loading',
  name: 'Loading workspace',
  type: 'internal',
  description: 'Loading local InfraBinder data.',
  supportLevel: 'Local-first storage',
  qualityScore: 0,
  attentionSummary: 'Loading local data...',
  createdAt: '2026-06-25T00:00:00.000Z',
  updatedAt: '2026-06-25T00:00:00.000Z',
  reviewStatus: 'unknown',
}

const emptyData: InfraState = {
  workspaces: [],
  sites: [],
  locations: [],
  users: [],
  assets: [],
  services: [],
  procedures: [],
  procedureRuns: [],
  commandSnippets: [],
  knownIssues: [],
  vendors: [],
  licenses: [],
  contracts: [],
  networkObjects: [],
  ipAddressRecords: [],
  racks: [],
  rackUnits: [],
  captureNotes: [],
  attachments: [],
  documents: [],
  documentVersions: [],
  packExports: [],
  tags: [],
  savedViews: [],
  templates: [],
  auditEvents: [],
}

/** `failed`: the stored data exists but could not be read, so nothing may be written. */
export type LoadState = 'loading' | 'ready' | 'failed'

export function useInfraBinderAppState() {
  const initialRoute = useMemo(() => parseAppRoute(window.location.pathname), [])
  const { canAccessHomelab, session: authSession } = useAuth()
  const offline = authSession.status === 'authenticated' && Boolean(authSession.offline)
  // The gateway decides about Homelab at every visit, so without it the records
  // stay in the store but are not shown.
  const homelabAvailable = canAccessHomelab && !offline
  const [stored, setStored] = useState<InfraState>(emptyData)
  const state = useMemo(
    () => homelabAvailable || !hasWorkspaceData(stored, HOMELAB_WORKSPACE_ID) ? stored : purgeWorkspaceData(stored, HOMELAB_WORKSPACE_ID),
    [homelabAvailable, stored],
  )
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [saveFailed, setSaveFailed] = useState(false)
  const dataReady = loadState === 'ready'
  const store = useMemo(() => {
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(scopedStorageName('infrabinder-data'))
    const session = createLocalStoreSession(createRepository(), setStored, () => channel?.postMessage('stored'))
    return { channel, session }
  }, [])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(initialRoute.workspaceId)
  const [view, setView] = useState<ViewId>(initialRoute.view)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  // Repository hydration is represented by stable page skeletons/empty shells.
  // A global toast is reserved for user actions, migrations and failures so it
  // never flashes over every page title during normal startup.
  const [saveStatus, showStatus] = useTransientText()
  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadAppSettings())
  const saveRevisionRef = useRef(0)

  const shownPath = useRef('')
  useEffect(() => {
    // The first popstate listener of the app: a window runs them in the order they were added.
    const onPopState = (event: PopStateEvent) => {
      // Back is Escape while a dialog is open. Leaving the page under an editor would drop what was
      // typed, or move the open form to the workspace of another client.
      const dialog = [...document.querySelectorAll('dialog[open]')].at(-1)
      if (dialog) {
        event.stopImmediatePropagation()
        window.history.pushState({}, '', shownPath.current)
        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
        return
      }
      const route = parseAppRoute(window.location.pathname)
      setActiveWorkspaceId(route.workspaceId)
      setView(route.view)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const nextPath = buildAppPath(activeWorkspaceId, view)
    shownPath.current = nextPath
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath)
  }, [activeWorkspaceId, view])

  useEffect(() => {
    let cancelled = false
    async function load() {
      // Restricted records of an account that lost its entitlement leave this
      // browser before anything is shown, files and rollback copies included.
      if (!canAccessHomelab) await clearRestrictedWorkspace(currentBrowserStorageScope())
      const loaded = await store.session.load()
      if (cancelled) return
      setLoadState('ready')
      void loadImportSnapshots()
        .then((importSnapshots) => setAppSettings((current) => ({ ...current, importSnapshots })))
        .catch(() => undefined)
      if (loaded.attachments.some((attachment) => attachment.blobDataUrl)) {
        const migrated = await migrateInlineAttachmentBlobs(loaded.attachments)
        await store.session.change(loaded, { ...loaded, attachments: migrated.attachments })
      }
    }
    load().catch(() => {
      // Never continue with sample data here: the next save would replace the
      // real records that could not be read.
      if (!cancelled) setLoadState((current) => current === 'ready' ? current : 'failed')
    })
    return () => {
      cancelled = true
    }
  }, [store, canAccessHomelab])

  // Several tabs share one store. A save in one of them reaches the others at once.
  useEffect(() => {
    if (!dataReady) return
    const refresh = () => { void store.session.load().catch(() => undefined) }
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (store.session.hasUnsavedChanges()) event.preventDefault()
    }
    store.channel?.addEventListener('message', refresh)
    window.addEventListener('beforeunload', warnBeforeLeaving)
    return () => {
      store.channel?.removeEventListener('message', refresh)
      window.removeEventListener('beforeunload', warnBeforeLeaving)
    }
  }, [store, dataReady])

  useEffect(() => {
    const takeOverSettings = (event: StorageEvent) => {
      if (event.key !== scopedStorageName(SETTINGS_STORAGE_KEY)) return
      setAppSettings((current) => ({ ...loadAppSettings(), importSnapshots: current.importSnapshots }))
    }
    window.addEventListener('storage', takeOverSettings)
    return () => window.removeEventListener('storage', takeOverSettings)
  }, [])

  // Entitled accounts receive the current Homelab dataset from the gateway.
  // Edits made in this browser are kept; see applyWorkspaceDataset.
  useEffect(() => {
    if (!dataReady || !homelabAvailable) return
    let cancelled = false
    fetchHomelabDataset()
      .then(({ workspaceId, dataset }) => cancelled ? undefined : store.session.applyServedWorkspace(workspaceId, dataset))
      .catch(() => undefined) // The copy from the previous visit stays available.
    return () => {
      cancelled = true
    }
  }, [store, homelabAvailable, dataReady])

  const visibleWorkspaces = useMemo(
    () => state.workspaces.filter((workspace) => !workspace.archivedAt),
    [state.workspaces],
  )
  const activeWorkspace: Workspace = visibleWorkspaces.find((workspace) => workspace.id === activeWorkspaceId)
    ?? visibleWorkspaces[0]
    ?? state.workspaces[0]
    ?? fallbackWorkspace

  useEffect(() => {
    if (dataReady && activeWorkspace.id !== fallbackWorkspace.id) rememberWorkspace(activeWorkspace.id)
  }, [activeWorkspace.id, dataReady])

  // On a first visit, or when the last workspace is gone, pages outside a workspace show the first
  // one. The menu has to lead there too.
  useEffect(() => {
    if (!dataReady || activeWorkspace.id === fallbackWorkspace.id) return
    if (view === 'not-found' || isGlobalView(view)) setActiveWorkspaceId(activeWorkspace.id)
  }, [activeWorkspace.id, dataReady, view])

  useEffect(() => {
    if (!dataReady || view === 'not-found' || isGlobalView(view)) return
    if (!visibleWorkspaces.some((workspace) => workspace.id === activeWorkspaceId)) setView('not-found')
  }, [activeWorkspaceId, dataReady, view, visibleWorkspaces])

  const scoped = useMemo<ScopedWorkspaceData>(
    () => buildScopedWorkspaceData(state, activeWorkspace.id),
    [state, activeWorkspace.id],
  )

  // User navigation fades the main column in (see fadePageIn); route sync stays instant.
  const navigateView = useCallback((nextView: ViewId) => {
    setView(nextView)
    fadePageIn()
  }, [])

  const openWorkspace = (workspaceId: string, nextView: ViewId = 'dashboard') => {
    setActiveWorkspaceId(workspaceId)
    setView(nextView)
    setMobileMenuOpen(false)
    fadePageIn()
  }

  /** Merges into what is stored now, which another tab may have changed. */
  const patchSettings = (patch: Partial<AppSettings>) => {
    const next = normalizeAppSettings({ ...loadAppSettings(), ...patch })
    saveAppSettings(next)
    setAppSettings((current) => ({ ...next, importSnapshots: current.importSnapshots }))
  }

  const persistSettings = (next: AppSettings) => {
    const changed = Object.entries(next).filter(([key, value]) => key !== 'importSnapshots' && value !== appSettings[key as keyof AppSettings])
    patchSettings(Object.fromEntries(changed))
  }

  const persistImportSnapshots = async (change: (stored: ImportRollbackSnapshot[]) => ImportRollbackSnapshot[]) => {
    const importSnapshots = await updateImportSnapshots(change)
    setAppSettings((current) => ({ ...current, importSnapshots }))
  }

  const settleSave = async (save: Promise<void>, status: string) => {
    const revision = ++saveRevisionRef.current
    try {
      await save
      setSaveFailed(false)
      patchSettings({ lastSavedAt: new Date().toISOString() })
      if (revision === saveRevisionRef.current) showStatus(status)
      return true
    } catch {
      setSaveFailed(true)
      showStatus('')
      return false
    }
  }

  /**
   * Shows `incoming` right away and resolves to whether it was stored. Callers
   * derive it from the state of their render, which may be older than the
   * current one after a dialog or a file read; the session merges the two.
   */
  const persistState = (incoming: InfraState, status = 'Saved locally') => {
    const next = homelabAvailable ? incoming : purgeWorkspaceData(incoming, HOMELAB_WORKSPACE_ID)
    return settleSave(store.session.change(state, next), status)
  }

  const retrySave = () => settleSave(store.session.retry(), 'Saved locally')

  const persistWithAudits = (next: InfraState, events: AuditEventInput[], status = 'Saved locally') => (
    persistState({
      ...next,
      auditEvents: events.reduce((items, event) => appendAuditEvent(items, event), next.auditEvents ?? []),
    }, status)
  )

  const persistWithAudit = (next: InfraState, event: AuditEventInput, status = 'Saved locally') => (
    persistWithAudits(next, [event], status)
  )

  return {
    state,
    loadState,
    offline,
    saveFailed,
    retrySave,
    data: state,
    activeWorkspaceId,
    setActiveWorkspaceId,
    activeWorkspace,
    visibleWorkspaces,
    scoped,
    view,
    setView: navigateView,
    mobileMenuOpen,
    setMobileMenuOpen,
    saveStatus,
    appSettings,
    persistSettings,
    persistImportSnapshots,
    patchSettings,
    persistState,
    persistWithAudits,
    persistWithAudit,
    setTransientStatus: showStatus,
    openWorkspace,
  }
}
