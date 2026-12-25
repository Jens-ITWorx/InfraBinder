import type { AttentionModel } from '../lib/attention'
import { AnimatedFigure } from '../components/panels/AnimatedFigure'
import type { ViewId } from '../types/appContracts'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../theme/ThemeContext'

type StatusBarProps = {
  attention: AttentionModel | null
  onBackup: () => void
  saveStatus: string
  /** The latest change is only in this tab: the browser refused to store it. */
  saveFailed: boolean
  onRetrySave: () => void
  offline: boolean
  setView: (view: ViewId) => void
  workspaceName: string
  /** On pages outside a workspace the strip names which workspace its figures belong to. */
  showWorkspace: boolean
}

const stateLabel = { calm: 'In order', watch: 'Watch', attention: 'Attention' } as const

/**
 * Fixed bottom slot. It owns the transient save message, so status never floats
 * over content, and carries the display switches (motion, presentation, theme).
 */
export function StatusBar({ onBackup, attention, saveStatus, saveFailed, onRetrySave, offline, setView, workspaceName, showWorkspace }: StatusBarProps) {
  const { motion, toggleMotion, presentation, togglePresentation, resolvedTheme, toggleTheme } = useTheme()
  const backup = attention?.lanes.find((lane) => lane.id === 'backup')

  return (
    <footer className="ib-statusbar" aria-label="Workspace strip">
      {attention && (
        <button
          type="button"
          className="ib-statusbar-cell"
          onClick={() => setView('missing-info')}
          data-testid="statusbar-attention"
          title={`${workspaceName}: open the review queue`}
        >
          <span className="ib-live-dot" data-state={attention.state} aria-hidden="true" />
          {showWorkspace && <span className="ib-statusbar-workspace">{workspaceName}</span>}
          <span>{stateLabel[attention.state]}</span>
          <span data-tone={attention.total ? 'warning' : 'signal'}>
            {attention.total ? <><AnimatedFigure value={attention.total} /> open</> : 'nothing open'}
          </span>
        </button>
      )}
      {attention && (
        <span className="ib-statusbar-cell" title={attention.empty ? 'No records documented yet, so there is nothing to score' : 'Average of the eight workspace health checks'}>
          <span>Health {attention.empty ? '—' : `${attention.score}%`}</span>
        </span>
      )}
      {backup && (
        <button type="button" className="ib-statusbar-cell" onClick={onBackup} title={backup.summary}>
          <span data-tone={backup.severity === 'critical' ? 'danger' : backup.severity === 'warning' ? 'warning' : undefined}>
            Backup · {backup.severity === 'ok' ? 'current' : backup.severity === 'info' ? 'unknown' : backup.severity}
          </span>
        </button>
      )}
      {offline && <span className="ib-statusbar-cell" title="The gateway is out of reach. Your work is saved in this browser." data-testid="statusbar-offline"><span data-tone="warning">Offline</span></span>}
      {saveFailed && (
        <button type="button" className="ib-statusbar-cell" onClick={onRetrySave} data-testid="retry-save" title="The browser refused to store your latest changes. Keep this page open and try again.">
          <span role="alert" data-tone="danger">Not saved · Retry</span>
        </button>
      )}
      <div data-testid="app-status" role="status" aria-live="polite" className="ib-statusbar-cell ib-statusbar-message">{saveStatus && <span key={saveStatus} className="ib-save-feedback">{saveStatus}</span>}</div>
      <button type="button" className="ib-statusbar-cell ib-statusbar-switch" aria-pressed={motion === 'on'} onClick={toggleMotion} data-testid="toggle-motion">
        <i aria-hidden="true" /> Motion
      </button>
      <button type="button" className="ib-statusbar-cell ib-statusbar-icon" aria-pressed={presentation === 'on'} onClick={togglePresentation} data-testid="toggle-presentation" aria-label="Presentation mode" title={presentation === 'on' ? 'Presentation mode on: larger type and stronger contrast' : 'Presentation mode: larger type and stronger contrast'}>
        <Monitor size={14} aria-hidden="true" />
      </button>
      <button type="button" className="ib-statusbar-cell ib-statusbar-icon" onClick={toggleTheme} aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
        {resolvedTheme === 'dark' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
      </button>
    </footer>
  )
}
