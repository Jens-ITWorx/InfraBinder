import { useEffect, useMemo, useRef, useState } from 'react'
import type { Workspace } from '../types'
import { appendAuditEvent, type AuditEventInput } from '../lib/lifecycle'
import { createDemoSeedData, createRepository, type LocalFirstData } from '../lib/repository'
import { purgeWorkspaceData } from '../lib/workspaceInjection'
import { useAuth } from '../auth/useAuth'
import { fetchHomelabDataset } from '../auth/authClient'
import {
  loadAppSettings,
  normalizeAppSettings,
  saveAppSettings,
  type AppSettings,
} from '../lib/settings'
import { migrateInlineAttachmentBlobs } from '../lib/attachmentBlobStore'
import type { ScopedWorkspaceData, ViewId } from '../types/appContracts'
import { buildScopedWorkspaceData } from '../lib/workspaceScope'
import { buildAppPath, isGlobalView, parseAppRoute } from './routes'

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

const HOMELAB_WORKSPACE_ID = 'ws-homelab'

export function useInfraBinderAppState() {
  const initialRoute = useMemo(() => parseAppRoute(window.location.pathname), [])
  const repository = useMemo(() => createRepository(), [])
  const { canAccessHomelab } = useAuth()
  const [state, setState] = useState<InfraState>(emptyData)
  const [dataReady, setDataReady] = useState(false)
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(initialRoute.workspaceId)
  const [view, setView] = useState<ViewId>(initialRoute.view)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  // Repository hydration is represented by stable page skeletons/empty shells.
  // A global toast is reserved for user actions, migrations and failures so it
  // never flashes over every page title during normal startup.
  const [saveStatus, setSaveStatus] = useState('')
  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadAppSettings())
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())
  const saveRevisionRef = useRef(0)
  const statusTimeoutRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (statusTimeoutRef.current !== null) window.clearTimeout(statusTimeoutRef.current)
  }, [])

  useEffect(() => {
    const onPopState = () => {
      const route = parseAppRoute(window.location.pathname)
      setActiveWorkspaceId(route.workspaceId)
      setView(route.view)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const nextPath = buildAppPath(activeWorkspaceId, view)
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath)
  }, [activeWorkspaceId, view])

  useEffect(() => {
    let cancelled = false
    repository.loadAllData().then(async (loaded) => {
      if (cancelled) return
      let safeLoaded = loaded

      // Sanitize restricted workspace records before the first render. A demo
      // session must never briefly inherit Homelab data cached by a previously
      // entitled account, including in global import/export surfaces.
      if (!canAccessHomelab) {
        safeLoaded = purgeWorkspaceData(loaded, HOMELAB_WORKSPACE_ID)
      }

      const inlineBlobCount = safeLoaded.attachments.filter((attachment) => attachment.blobDataUrl).length
      if (inlineBlobCount) {
        try {
          const migrated = await migrateInlineAttachmentBlobs(safeLoaded.attachments)
          const normalized = await repository.saveAllData({ ...safeLoaded, attachments: migrated.attachments })
          if (cancelled) return
          setState(normalized)
          setSaveStatus(`Local data loaded; ${migrated.migratedIds.length} attachment blobs migrated`)
        } catch {
          if (cancelled) return
          setState(safeLoaded)
          setSaveStatus('Local data loaded; attachment blob migration skipped')
        }
      } else setState(safeLoaded)
      setDataReady(true)
      if (inlineBlobCount) window.setTimeout(() => setSaveStatus(''), 3200)
    }).catch(() => {
      if (!cancelled) {
        setState(createDemoSeedData())
        setSaveStatus('Could not load local data; using sample seed')
        setDataReady(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [repository, canAccessHomelab])

  // Sync the backend-gated Homelab workspace into the local store. Entitled
  // accounts receive the real dataset from the server; everyone else has any
  // locally-cached Homelab records purged so restricted data is never shown.
  useEffect(() => {
    if (!dataReady) return
    let cancelled = false
    async function syncHomelab() {
      try {
        if (canAccessHomelab) {
          const { workspaceId, dataset } = await fetchHomelabDataset()
          const next = await repository.applyWorkspaceDataset(workspaceId, dataset)
          if (!cancelled) setState(next)
        } else {
          const hasHomelab = state.workspaces.some((workspace) => workspace.id === HOMELAB_WORKSPACE_ID)
          if (hasHomelab) {
            const next = await repository.clearWorkspaceData(HOMELAB_WORKSPACE_ID)
            if (!cancelled) {
              setState(next)
              setActiveWorkspaceId((current) => (current === HOMELAB_WORKSPACE_ID ? 'ws-acme' : current))
            }
          }
        }
      } catch {
        // Network/permission failure: leave demo data intact, keep Homelab hidden.
        if (!cancelled && !canAccessHomelab) {
          const hasHomelab = state.workspaces.some((workspace) => workspace.id === HOMELAB_WORKSPACE_ID)
          if (hasHomelab) {
            const next = await repository.clearWorkspaceData(HOMELAB_WORKSPACE_ID)
            if (!cancelled) setState(next)
          }
        }
      }
    }
    void syncHomelab()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repository, canAccessHomelab, dataReady])

  const visibleWorkspaces = useMemo(
    () => state.workspaces.filter(
      (workspace) =>
        !workspace.archivedAt && (workspace.id !== HOMELAB_WORKSPACE_ID || canAccessHomelab),
    ),
    [canAccessHomelab, state.workspaces],
  )
  const activeWorkspace: Workspace = visibleWorkspaces.find((workspace) => workspace.id === activeWorkspaceId)
    ?? visibleWorkspaces[0]
    ?? state.workspaces[0]
    ?? fallbackWorkspace

  useEffect(() => {
    if (!dataReady || view === 'not-found' || isGlobalView(view)) return
    if (!visibleWorkspaces.some((workspace) => workspace.id === activeWorkspaceId)) setView('not-found')
  }, [activeWorkspaceId, dataReady, view, visibleWorkspaces])

  const scoped = useMemo<ScopedWorkspaceData>(
    () => buildScopedWorkspaceData(state, activeWorkspace.id),
    [state, activeWorkspace.id],
  )

  const openWorkspace = (workspaceId: string, nextView: ViewId = 'dashboard') => {
    setActiveWorkspaceId(workspaceId)
    setView(nextView)
    setMobileMenuOpen(false)
  }

  const persistSettings = (next: AppSettings) => {
    const normalized = normalizeAppSettings(next)
    setAppSettings(normalized)
    saveAppSettings(normalized)
  }

  const patchSettings = (patch: Partial<AppSettings>) => {
    setAppSettings((current) => {
      const next = normalizeAppSettings({ ...current, ...patch })
      saveAppSettings(next)
      return next
    })
  }

  const persistState = (incoming: InfraState, status = 'Saved locally') => {
    const next = canAccessHomelab ? incoming : purgeWorkspaceData(incoming, HOMELAB_WORKSPACE_ID)
    const revision = ++saveRevisionRef.current
    setState(next)
    setSaveStatus(status)
    patchSettings({ lastSavedAt: new Date().toISOString() })
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        try {
          const saved = await repository.saveAllData(next)
          if (revision === saveRevisionRef.current) setState(saved)
        } catch {
          if (revision === saveRevisionRef.current) setSaveStatus('Save failed')
        }
      })
    if (statusTimeoutRef.current !== null) window.clearTimeout(statusTimeoutRef.current)
    statusTimeoutRef.current = window.setTimeout(() => {
      if (revision === saveRevisionRef.current) setSaveStatus('')
    }, 1800)
  }

  const persistWithAudits = (next: InfraState, events: AuditEventInput[], status = 'Saved locally') => {
    persistState({
      ...next,
      auditEvents: events.reduce((items, event) => appendAuditEvent(items, event), next.auditEvents ?? []),
    }, status)
  }

  const persistWithAudit = (next: InfraState, event: AuditEventInput, status = 'Saved locally') => {
    persistWithAudits(next, [event], status)
  }

  const setTransientStatus = (status: string, timeout = 1800) => {
    setSaveStatus(status)
    if (statusTimeoutRef.current !== null) window.clearTimeout(statusTimeoutRef.current)
    statusTimeoutRef.current = window.setTimeout(() => setSaveStatus(''), timeout)
  }

  return {
    repository,
    state,
    setState,
    dataReady,
    data: state,
    activeWorkspaceId,
    setActiveWorkspaceId,
    activeWorkspace,
    visibleWorkspaces,
    scoped,
    view,
    setView,
    mobileMenuOpen,
    setMobileMenuOpen,
    saveStatus,
    setSaveStatus,
    appSettings,
    persistSettings,
    patchSettings,
    persistState,
    persistWithAudits,
    persistWithAudit,
    setTransientStatus,
    openWorkspace,
  }
}
