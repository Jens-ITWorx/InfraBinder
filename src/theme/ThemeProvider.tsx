import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext, type ThemeContextValue } from './ThemeContext'
import { applyTheme, persistMode, storedMode, type ResolvedTheme, type ThemeMode } from './theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(storedMode)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => applyTheme(mode))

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
  }), [mode, resolvedTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
