export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'infrabinder-theme'

export function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function storedMode(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'dark'
  const stored = localStorage.getItem(THEME_STORAGE_KEY)
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'dark'
}

export function persistMode(mode: ThemeMode): void {
  localStorage.setItem(THEME_STORAGE_KEY, mode)
}

export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = mode === 'system' ? systemTheme() : mode
  if (typeof document === 'undefined') return resolved
  document.documentElement.dataset.theme = resolved
  document.documentElement.style.colorScheme = resolved
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0e1013' : '#f1efeb')
  return resolved
}

export function initializeTheme(): void {
  applyTheme(storedMode())
  applyMotion(storedMotion())
  applyPresentation(storedPresentation())
}

export type MotionMode = 'on' | 'off'
export type PresentationMode = 'on' | 'off'

const MOTION_STORAGE_KEY = 'infrabinder-motion'
const PRESENTATION_STORAGE_KEY = 'infrabinder-presentation'

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function storedMotion(): MotionMode {
  if (typeof localStorage === 'undefined') return 'on'
  const stored = localStorage.getItem(MOTION_STORAGE_KEY)
  if (stored === 'on' || stored === 'off') return stored
  return prefersReducedMotion() ? 'off' : 'on'
}

export function storedPresentation(): PresentationMode {
  if (typeof localStorage === 'undefined') return 'off'
  return localStorage.getItem(PRESENTATION_STORAGE_KEY) === 'on' ? 'on' : 'off'
}

export function applyMotion(mode: MotionMode, persist = false): MotionMode {
  if (typeof document !== 'undefined') document.documentElement.dataset.motion = mode
  if (persist) localStorage.setItem(MOTION_STORAGE_KEY, mode)
  return mode
}

export function applyPresentation(mode: PresentationMode, persist = false): PresentationMode {
  if (typeof document !== 'undefined') document.documentElement.dataset.presentation = mode
  if (persist) localStorage.setItem(PRESENTATION_STORAGE_KEY, mode)
  return mode
}

export type SystemState = 'calm' | 'watch' | 'attention'

/** The ambient light reacts to the workspace state; set from the attention model. */
export function applySystemState(state: SystemState): void {
  if (typeof document !== 'undefined') document.documentElement.dataset.systemState = state
}

/** True when the Motion switch is on and the OS does not ask for reduced motion. */
export function motionAllowed(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.dataset.motion !== 'off' && !prefersReducedMotion()
}

/**
 * Fades the main column in after a navigation. The new page works from the first moment. A view transition
 * can also fade the old page out, but the browser drops every click while one runs.
 */
export function fadePageIn(): void {
  if (!motionAllowed()) return
  requestAnimationFrame(() => {
    document.getElementById('workspace-content')?.animate([{ opacity: 0 }, { opacity: 1 }], { id: 'page-in', duration: 220, easing: 'ease-out' })
  })
}
