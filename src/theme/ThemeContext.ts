import { createContext, useContext } from 'react'
import type { MotionMode, PresentationMode, ResolvedTheme, ThemeMode } from './theme'

export type ThemeContextValue = {
  mode: ThemeMode
  resolvedTheme: ResolvedTheme
  setMode: (mode: ThemeMode) => void
  toggleTheme: () => void
  motion: MotionMode
  toggleMotion: () => void
  presentation: PresentationMode
  togglePresentation: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used within ThemeProvider')
  return value
}
