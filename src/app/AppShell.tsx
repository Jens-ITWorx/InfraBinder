import { BackupNavigation } from '../features/shared/backupNavigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FileText, Inbox, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react'
import type { Workspace } from '../types'
import type { ViewId } from '../types/appContracts'
import { InfraBinderLogo } from '../components/brand/InfraBinderLogo'
import { MobileNav, Navigation } from './AppNavigation'
import { PwaStatus } from './PwaStatus'
import { UserMenu } from './UserMenu'
import { StatusBar } from './StatusBar'
import { isGlobalView } from './routes'
import { navGroups } from './navigation'
import { PageIdentity, domainForView } from '../components/domain/domains'
import type { AttentionModel } from '../lib/attention'

type AppShellProps = {
  activeWorkspace: Workspace
  visibleWorkspaces: Workspace[]
  view: ViewId
  setView: (view: ViewId) => void
  openWorkspace: (workspaceId: string, view?: ViewId) => void
  mobileMenuOpen: boolean
  setMobileMenuOpen: (open: boolean) => void
  saveStatus: string
  saveFailed: boolean
  onRetrySave: () => void
  offline: boolean
  sampleRestoreState: string
  onQuickAdd: () => void
  onOpenCommandPalette: () => void
  content: ReactNode
  attention: AttentionModel | null
  children?: ReactNode
}

export function AppShell({
  activeWorkspace,
  visibleWorkspaces,
  view,
  setView,
  openWorkspace,
  mobileMenuOpen,
  setMobileMenuOpen,
  saveStatus,
  saveFailed,
  onRetrySave,
  offline,
  sampleRestoreState,
  onQuickAdd,
  onOpenCommandPalette,
  content,
  attention,
  children,
}: AppShellProps) {
  const [backupRequest, setBackupRequest] = useState(0)
  const openBackup = () => {
    setBackupRequest(value => value + 1)
    setView('settings')
    mainRef.current?.scrollTo(0, 0)
  }
  useEffect(() => {
    if (view !== 'settings') setBackupRequest(0)
  }, [view])
  const [railCollapsed, setRailCollapsed] = useState(() => typeof localStorage !== 'undefined' && localStorage.getItem('infrabinder-rail') === 'collapsed')
  const toggleRail = () => {
    const next = !railCollapsed
    localStorage.setItem('infrabinder-rail', next ? 'collapsed' : 'expanded')
    setRailCollapsed(next)
  }
  const domain = domainForView(view)
  const identity = useMemo(() => {
    const item = navGroups.flatMap((group) => group.items).find((entry) => entry.id === view)
    return item ? { domain, icon: item.icon } : null
  }, [domain, view])
  const mainRef = useRef<HTMLElement | null>(null)
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null)
  const mobileDialogRef = useRef<HTMLDivElement | null>(null)
  const mobileCloseButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0 })
    window.scrollTo({ top: 0, left: 0 })
  }, [activeWorkspace.id, view])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const previousOverflow = document.body.style.overflow
    const menuButton = mobileMenuButtonRef.current
    const desktop = window.matchMedia('(min-width: 64rem)')
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false) }
    desktop.addEventListener('change', closeOnDesktop)
    document.body.style.overflow = 'hidden'
    const focusFrame = window.requestAnimationFrame(() => mobileCloseButtonRef.current?.focus())
    const containFocus = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileMenuOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const dialog = mobileDialogRef.current
      if (!dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      if (!focusable.length) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', containFocus)
    return () => {
      window.cancelAnimationFrame(focusFrame)
      window.removeEventListener('keydown', containFocus)
      desktop.removeEventListener('change', closeOnDesktop)
      document.body.style.overflow = previousOverflow
      menuButton?.focus()
    }
  }, [mobileMenuOpen, setMobileMenuOpen])

  const brand = (
    <button
      className="ib-rail-brand flex w-full min-w-0 items-center gap-3 rounded-sm px-1 py-1 text-left"
      onClick={() => { setView('workspaces'); setMobileMenuOpen(false) }}
      aria-label="Open workspaces overview"
      data-testid="open-workspaces-overview"
    >
      <InfraBinderLogo />
      <span className="ib-rail-label min-w-0">
        <span className="block truncate text-[0.95rem] font-semibold tracking-[-0.02em] text-[var(--ib-text-strong)]">InfraBinder</span>
        <span className="ib-micro block truncate text-[var(--ib-primary-strong)]">by ITWorx</span>
      </span>
    </button>
  )

  return (
    <div data-view={view} data-domain={domain} data-rail={railCollapsed ? 'collapsed' : 'expanded'} className="ib-app-frame min-h-screen overflow-x-hidden text-slate-800 lg:grid lg:h-screen lg:overflow-hidden">
      <div className="ib-ambient" aria-hidden="true" />
      <a className="ib-skip-link" href="#workspace-content" inert={mobileMenuOpen}>Skip to content</a>
      <aside className="ib-shell-aside hidden h-screen min-h-0 flex-col px-3 pb-3 pt-3 lg:flex" inert={mobileMenuOpen}>
        {brand}
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-0.5">
          <Navigation view={view} setView={setView} hasWorkspace={Boolean(activeWorkspace)} attention={attention} showAll={railCollapsed} />
        </div>
        <div className="ib-rail-foot flex items-center justify-between gap-2 border-t border-[var(--ib-hairline)] px-1 pt-3">
          <div className="ib-rail-foot-brand">
            <span className="ib-owner-signature"><span>IT</span>Worx</span>
          </div>
          <button type="button" className="ib-icon-button" onClick={toggleRail} aria-label={railCollapsed ? 'Expand navigation' : 'Collapse navigation'} title={railCollapsed ? 'Expand navigation' : 'Collapse navigation'}>
            {railCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:min-h-0" inert={mobileMenuOpen}>
        <header className="ib-shell-topbar sticky top-0 z-40 lg:static">
          <div className="ib-topbar-content flex h-full items-center gap-2 px-3 sm:px-5">
            <button ref={mobileMenuButtonRef} className="ib-icon-button h-10 w-10 shrink-0 lg:hidden" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation" aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation-drawer">
              <Menu size={20} />
            </button>
            <div className="ib-topbar-search-group min-w-0 flex-1">
              <button type="button" className="ib-shell-search flex w-full items-center px-3 text-left text-[13px] transition" onClick={onOpenCommandPalette} data-testid="open-command-palette">
                <Search size={15} className="mr-2 shrink-0" />
                <span className="min-w-0 flex-1 truncate"><span className="sm:hidden">Search</span><span className="hidden sm:inline">Find records and actions…</span></span>
                <kbd className="ib-reveal-kbd ml-2 hidden px-1.5 py-0.5 text-[10px] sm:inline">Ctrl K</kbd>
              </button>
            </div>
            <div className="ib-topbar-context hidden items-center sm:flex">
              <label className="flex items-center">
                <span className="sr-only">Switch environment</span>
                <select
                  value={activeWorkspace.id}
                  onChange={(event) => openWorkspace(event.target.value)}
                  className="ib-shell-select w-[12rem] px-2.5 text-xs outline-none"
                >
                  {visibleWorkspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>{workspace.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ib-topbar-divider hidden lg:block" aria-hidden="true" />
            <div className="ib-topbar-actions flex shrink-0 items-center gap-1.5">
              <span className="hidden max-w-28 truncate text-xs font-semibold text-[var(--ib-text-muted)] min-[460px]:inline sm:hidden">{activeWorkspace.name}</span>
              <div className="ib-topbar-create-cluster hidden items-center xl:flex">
                <button className="ib-topbar-primary hidden items-center gap-2 px-3 text-xs xl:flex" onClick={() => setView('doc-generator')}>
                  <FileText size={14} /> Generate doc
                </button>
              </div>
              <button className="ib-icon-button lg:hidden" onClick={() => setView('capture-inbox')} aria-label="Open capture inbox" title="Capture inbox">
                <Inbox size={16} />
              </button>
              <UserMenu onOpenProfile={() => setView('profile')} />
            </div>
          </div>
        </header>

        <div data-testid="reset-demo-status" className="sr-only" aria-live="polite">{sampleRestoreState}</div>
        <div data-testid="sample-restore-status" className="sr-only" aria-hidden="true">{sampleRestoreState}</div>

        <main id="workspace-content" tabIndex={-1} ref={mainRef} className="ib-app-main min-h-0 min-w-0 flex-1 py-4 pb-24 lg:overflow-y-auto lg:py-6">
          <div className="ib-app-content">
            <BackupNavigation.Provider value={{ request: backupRequest, open: openBackup }}><PageIdentity.Provider value={identity}>{content}</PageIdentity.Provider></BackupNavigation.Provider>
          </div>
        </main>
        <StatusBar onBackup={openBackup} attention={attention} saveStatus={saveStatus} saveFailed={saveFailed} onRetrySave={onRetrySave} offline={offline} setView={setView} workspaceName={activeWorkspace.name} showWorkspace={isGlobalView(view) || view === 'not-found'} />
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm lg:hidden" onClick={() => setMobileMenuOpen(false)}>
          <div ref={mobileDialogRef} id="mobile-navigation-drawer" role="dialog" aria-modal="true" aria-label="Navigation" tabIndex={-1} className="ib-shell-aside flex h-full w-80 max-w-[88vw] flex-col p-4" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex-1">{brand}</div>
              <button ref={mobileCloseButtonRef} className="ml-2 grid min-h-11 min-w-11 place-items-center rounded-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation">
                <X size={18} />
              </button>
            </div>
            <label className="ib-micro mb-3 grid gap-1.5">
              Workspace
              <select value={activeWorkspace.id} className="ib-shell-select min-h-11 w-full px-3 text-sm normal-case tracking-normal" onChange={(event) => { openWorkspace(event.target.value); setMobileMenuOpen(false) }}>
                {visibleWorkspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
              </select>
            </label>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Navigation view={view} setView={(next) => { setView(next); setMobileMenuOpen(false) }} hasWorkspace={Boolean(activeWorkspace)} attention={attention} />
            </div>
          </div>
        </div>
      )}

      <div className="contents" inert={mobileMenuOpen}><MobileNav view={view} setView={setView} onAdd={onQuickAdd} onMore={() => setMobileMenuOpen(true)} /></div>
      <PwaStatus />
      <div className="contents" inert={mobileMenuOpen}>{children}</div>
    </div>
  )
}
