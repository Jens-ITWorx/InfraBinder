import { useEffect, useRef, type ReactNode } from 'react'
import { FileText, Inbox, Menu, Search, X } from 'lucide-react'
import type { Workspace } from '../types'
import type { ViewId } from '../types/appContracts'
import { InfraBinderLogo } from '../components/brand/InfraBinderLogo'
import { MobileNav, Navigation, WorkspaceScope } from './AppNavigation'
import { PwaStatus } from './PwaStatus'
import { UserMenu } from './UserMenu'
import { ThemeToggle } from '../theme/ThemeToggle'

type AppShellProps = {
  activeWorkspace: Workspace
  visibleWorkspaces: Workspace[]
  view: ViewId
  setView: (view: ViewId) => void
  openWorkspace: (workspaceId: string, view?: ViewId) => void
  mobileMenuOpen: boolean
  setMobileMenuOpen: (open: boolean) => void
  saveStatus: string
  sampleRestoreState: string
  onQuickAdd: () => void
  onOpenCommandPalette: () => void
  content: ReactNode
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
  sampleRestoreState,
  onQuickAdd,
  onOpenCommandPalette,
  content,
  children,
}: AppShellProps) {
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
      className="flex w-full min-w-0 items-center gap-3 rounded-md px-1 py-1 text-left text-white hover:bg-white/5"
      onClick={() => { setView('workspaces'); setMobileMenuOpen(false) }}
      aria-label="Open workspaces overview"
      data-testid="open-workspaces-overview"
    >
      <InfraBinderLogo />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold tracking-[-0.015em] text-white">InfraBinder</span>
        <span className="ib-metadata block truncate text-xs uppercase tracking-[0.08em] text-[#aaa9b7]">An ITWorx platform</span>
      </span>
    </button>
  )

  return (
    <div data-view={view} className="ib-app-frame min-h-screen overflow-x-hidden bg-[var(--ib-canvas)] text-[#1a1b22] lg:grid lg:h-screen lg:overflow-hidden">
      <a className="ib-skip-link" href="#workspace-content" inert={mobileMenuOpen}>Skip to content</a>
      <aside className="ib-shell-aside hidden h-screen min-h-0 flex-col px-3.5 pb-4 pt-4 lg:flex" inert={mobileMenuOpen}>
        {brand}
        {view !== 'workspaces' && <WorkspaceScope workspace={activeWorkspace} />}
        <div className="mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
          <Navigation view={view} setView={setView} hasWorkspace={Boolean(activeWorkspace)} />
        </div>
        <div className="border-t border-white/10 px-2 pt-4">
          <div className="ib-owner-signature" aria-label="Built by ITWorx">
            <span>IT</span>Worx
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:min-h-0" inert={mobileMenuOpen}>
        <header className="ib-shell-topbar sticky top-0 z-40 lg:static">
          <div className="ib-topbar-content flex min-h-16 items-center gap-2.5 px-3 sm:px-5">
            <button ref={mobileMenuButtonRef} className="ib-icon-button h-10 w-10 shrink-0 lg:hidden" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation" aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation-drawer">
              <Menu size={20} />
            </button>
            <div className="ib-topbar-search-group min-w-0 flex-1">
              <button type="button" className="ib-shell-search flex h-10 w-full items-center px-3.5 text-left text-[13px] transition" onClick={onOpenCommandPalette} data-testid="open-command-palette">
                <Search size={15} className="mr-2 shrink-0" />
                <span className="min-w-0 flex-1 truncate"><span className="sm:hidden">Search</span><span className="hidden sm:inline">Find records and actions…</span></span>
                <kbd className="ml-2 hidden rounded border border-[#d7d4e2] bg-white px-1.5 py-0.5 text-[10px] text-[#777587] sm:inline">Ctrl K</kbd>
              </button>
            </div>
            <div className="ib-topbar-context hidden items-center sm:flex">
              <label className="flex items-center">
                <span className="sr-only">Switch environment</span>
                <select
                  value={activeWorkspace.id}
                  onChange={(event) => openWorkspace(event.target.value)}
                  className="ib-shell-select w-[11.5rem] px-3 py-2 text-xs font-semibold outline-none"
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
                <button className="ib-topbar-primary hidden h-10 items-center gap-2 px-3.5 text-xs font-semibold xl:flex" onClick={() => setView('doc-generator')}>
                  <FileText size={14} /> Generate doc
                </button>
              </div>
              <button className="ib-icon-button h-10 w-10" onClick={() => setView('capture-inbox')} aria-label="Open capture inbox" title="Capture inbox">
                <Inbox size={16} />
              </button>
              <ThemeToggle className="h-10 w-10" />
              <UserMenu onOpenProfile={() => setView('profile')} />
            </div>
          </div>
        </header>

        <div data-testid="reset-demo-status" className="sr-only" aria-live="polite">{sampleRestoreState}</div>
        <div data-testid="sample-restore-status" className="sr-only" aria-hidden="true">{sampleRestoreState}</div>
        {saveStatus && (
          <div data-testid="app-status" role="status" aria-live="polite" className="ib-save-toast fixed bottom-24 left-4 right-4 z-[60] rounded-md px-4 py-3 text-sm font-medium sm:bottom-auto sm:left-auto sm:right-5 sm:top-20 sm:max-w-sm">
            {saveStatus}
          </div>
        )}

        <main id="workspace-content" tabIndex={-1} ref={mainRef} className="ib-app-main min-h-0 min-w-0 flex-1 py-4 pb-24 lg:overflow-y-auto lg:py-5">
          <div className="ib-app-content">
            {content}
          </div>
        </main>
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-[#171820]/55 backdrop-blur-sm lg:hidden" onClick={() => setMobileMenuOpen(false)}>
          <div ref={mobileDialogRef} id="mobile-navigation-drawer" role="dialog" aria-modal="true" aria-label="Navigation" tabIndex={-1} className="flex h-full w-80 max-w-[88vw] flex-col bg-[#24252e] p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex-1">{brand}</div>
              <button ref={mobileCloseButtonRef} className="ml-2 grid min-h-11 min-w-11 place-items-center rounded-md text-[#aaa9b7] hover:bg-white/10 hover:text-white" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation">
                <X size={18} />
              </button>
            </div>
            <label className="mb-3 grid gap-1.5 text-xs font-semibold text-indigo-100">
              Workspace
              <select value={activeWorkspace.id} className="min-h-11 w-full rounded-md border border-white/20 bg-[#292a35] px-3 text-sm text-white" onChange={(event) => { openWorkspace(event.target.value); setMobileMenuOpen(false) }}>
                {visibleWorkspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
              </select>
            </label>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Navigation view={view} setView={(next) => { setView(next); setMobileMenuOpen(false) }} hasWorkspace={Boolean(activeWorkspace)} />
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
