import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { LogOut, RefreshCcw, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { useSignOutCheck } from '../auth/useSignOutCheck'
import { HomelabSignOutDialog } from '../components/dialogs/HomelabSignOutDialog'

function initialsOf(value: string): string {
  const source = value.trim()
  if (!source) return 'IB'
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'IB'
}

export function UserMenu({ onOpenProfile }: { onOpenProfile: () => void }) {
  const { session, identity, profile, signOut, reconnect } = useAuth()
  const { pending, requestSignOut, cancelSignOut } = useSignOutCheck()
  const [open, setOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const focusOnOpenRef = useRef<'first' | 'last'>('first')
  const triggerId = useId()
  const menuId = useId()

  function menuItems(): HTMLElement[] {
    return Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
  }

  function openMenu(focusTarget: 'first' | 'last' = 'first') {
    focusOnOpenRef.current = focusTarget
    setOpen(true)
  }

  useEffect(() => {
    function onClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  useEffect(() => {
    if (!open) return
    const items = menuItems()
    const target = focusOnOpenRef.current === 'last' ? items.at(-1) : items[0]
    target?.focus()
  }, [open])

  function onTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      openMenu('first')
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      openMenu('last')
    }
  }

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = menuItems()
    if (!items.length) return

    const activeIndex = items.indexOf(document.activeElement as HTMLElement)
    let nextIndex: number | undefined

    if (event.key === 'ArrowDown') {
      nextIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % items.length
    } else if (event.key === 'ArrowUp') {
      nextIndex = activeIndex < 0 ? items.length - 1 : (activeIndex - 1 + items.length) % items.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = items.length - 1
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
      return
    } else if (event.key === 'Tab') {
      setOpen(false)
      return
    }

    if (nextIndex !== undefined) {
      event.preventDefault()
      items[nextIndex]?.focus()
    }
  }

  const leave = async () => {
    setLogoutError('')
    setSigningOut(true)
    try {
      await signOut()
    } catch {
      setLogoutError('Sign-out could not be confirmed. Check your connection and try again.')
    } finally {
      setSigningOut(false)
    }
  }

  const isDemo = session.status === 'demo'
  const isOffline = session.status === 'authenticated' && Boolean(session.offline)
  const label = isDemo ? 'Demo' : profile?.name || identity?.email || 'Account'
  const avatarUrl = profile?.avatarUrl

  return (
    <div className="relative" ref={ref}>
      <button
        id={triggerId}
        ref={triggerRef}
        type="button"
        onClick={() => open ? setOpen(false) : openMenu('first')}
        onKeyDown={onTriggerKeyDown}
        className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-slate-100 text-[12px] font-medium text-slate-800"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
      >
        {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : initialsOf(label)}
      </button>

      {open && (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          aria-labelledby={triggerId}
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-lg border border-slate-200 bg-white"
        >
          <div className="border-b border-slate-200 px-4 py-3">
            <p className="truncate text-sm font-semibold text-slate-950">{label}</p>
            <p className="truncate text-[12px] text-slate-500">{isDemo ? 'Demo access — demo workspaces only' : identity?.email}</p>
            {!isDemo && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
                <ShieldCheck size={12} className={identity?.canAccessHomelab ? 'text-emerald-800' : 'text-slate-500'} />
                {identity?.canAccessHomelab ? 'Homelab access' : 'Demo workspaces only'}
              </div>
            )}
          </div>
          {!isDemo && (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => { setOpen(false); onOpenProfile() }}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-950 hover:bg-slate-50"
            >
              <UserRound size={16} className="text-slate-700" /> Profile settings
            </button>
          )}
          {isOffline && (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                setLogoutError('')
                void reconnect().then((connected) => {
                  if (connected) setOpen(false)
                  else setLogoutError('The gateway does not accept this session yet. Try again later, or sign out and sign in again.')
                })
              }}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-950 hover:bg-slate-50"
            >
              <RefreshCcw size={16} className="text-slate-700" /> Connect to the gateway
            </button>
          )}
          {logoutError && <p role="alert" className="px-4 pt-2 text-sm text-[var(--ib-text)]">{logoutError}</p>}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={signingOut}
            onClick={() => void requestSignOut(() => void leave())}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-rose-600 hover:bg-slate-50"
          >
            <LogOut size={16} /> {isDemo ? 'Exit demo' : 'Sign out'}
          </button>
        </div>
      )}
      {pending && (
        <HomelabSignOutDialog edits={pending.edits} onCancel={() => { cancelSignOut(); setOpen(false); triggerRef.current?.focus() }} onConfirm={() => { cancelSignOut(); pending.leave() }} />
      )}
    </div>
  )
}
