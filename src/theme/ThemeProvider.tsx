import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext, type ThemeContextValue } from './ThemeContext'
import {
  applyMotion,
  applyPresentation,
  applyTheme,
  persistMode,
  storedMode,
  storedMotion,
  storedPresentation,
  type MotionMode,
  type PresentationMode,
  type ResolvedTheme,
  type ThemeMode,
} from './theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(storedMode)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => applyTheme(mode))
  const [motion, setMotion] = useState<MotionMode>(() => applyMotion(storedMotion()))
  const [presentation, setPresentation] = useState<PresentationMode>(() => applyPresentation(storedPresentation()))

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => setResolvedTheme(applyTheme(mode))
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [mode])

  const value = useMemo<ThemeContextValue>(() => ({
    mode,
    resolvedTheme,
    setMode: (nextMode) => {
      persistMode(nextMode)
      setModeState(nextMode)
    },
    toggleTheme: () => {
      const nextMode = resolvedTheme === 'dark' ? 'light' : 'dark'
      persistMode(nextMode)
      setModeState(nextMode)
    },
    motion,
    toggleMotion: () => setMotion(applyMotion(motion === 'on' ? 'off' : 'on', true)),
    presentation,
    togglePresentation: () => setPresentation(applyPresentation(presentation === 'on' ? 'off' : 'on', true)),
  }), [mode, resolvedTheme, motion, presentation])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
