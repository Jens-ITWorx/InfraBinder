import { MoonStar, Sun } from 'lucide-react'
import { useTheme } from './ThemeContext'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  return (
    <button
      type="button"
      className={`ib-theme-toggle ${className}`}
      onClick={toggleTheme}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Lichte modus' : 'Nachtmodus'}
    >
      <span className="ib-theme-toggle-glow" aria-hidden="true" />
      {dark ? <Sun size={16} /> : <MoonStar size={16} />}
    </button>
  )
}
