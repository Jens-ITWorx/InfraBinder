import { useState } from 'react'
import { Star, Building2, ChevronRight, FlaskConical, Home, MoreHorizontal } from 'lucide-react'
import type { AttentionModel } from '../../lib/attention'
import type { Workspace } from '../../types'
import type { ViewId } from '../../types/appContracts'
import { ActionButton } from '../../components/panels/FeatureCard'
import { workspaceCardDisplay } from './workspaceDisplay'

export function WorkspaceCard({
  active, pinned, onPin,
  workspace,
  counts,
  attention = null,
  onOpenWorkspace,
  onEditWorkspace,
  onArchiveWorkspace,
  onDeleteWorkspace,
}: {
  active: boolean
  pinned: boolean
  onPin: () => void
  workspace: Workspace
  counts: { siteCount: number; userCount: number; assetCount: number; serviceCount: number }
  attention?: AttentionModel | null
  onOpenWorkspace: (id: string, view?: ViewId) => void
  onEditWorkspace: (workspace: Workspace) => void
  onArchiveWorkspace: (workspace: Workspace) => void
  onDeleteWorkspace: (workspace: Workspace) => void
}) {
  const [moreOpen, setMoreOpen] = useState(false)
  const display = workspaceCardDisplay(workspace)
  const Icon = workspace.type === 'lab' ? FlaskConical : workspace.type === 'internal' ? Home : Building2

  return (
    <article className="ib-workspace-card ib-portfolio-card" data-current={active} data-workspace-type={workspace.type} aria-labelledby={`workspace-name-${workspace.id}`}>
      <div className="ib-portfolio-spine" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="flex flex-1 flex-col p-4 pl-6 sm:p-5 sm:pl-7">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="ib-portfolio-type"><Icon size={13} strokeWidth={1.6} className="ib-portfolio-icon" aria-hidden="true" />{display.typeLabel}</span>
            <h2 id={`workspace-name-${workspace.id}`}>{display.name}</h2>
          </div>
          <button type="button" className="ib-pin ml-auto grid min-h-11 min-w-11 place-items-center" aria-label={`Pin ${display.name}`} aria-pressed={pinned} onClick={onPin}><Star size={16} fill={pinned ? 'currentColor' : 'none'} /></button>
          <button type="button" className="grid min-h-11 min-w-11 place-items-center rounded-md text-slate-500 hover:bg-slate-50" onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen} aria-controls={`workspace-actions-${workspace.id}`} aria-label={`More actions for ${display.name}`}>
            <MoreHorizontal size={17} />
          </button>
        </div>

        {display.description && <p className="ib-portfolio-description">{display.description}</p>}
        <dl className="ib-portfolio-inventory" aria-label="Workspace inventory">
          <div><dt>Assets</dt><dd>{counts.assetCount}</dd></div>
          <div><dt>Sites</dt><dd>{counts.siteCount}</dd></div>
          <div><dt>Services</dt><dd>{counts.serviceCount}</dd></div>
          <div><dt>People</dt><dd>{counts.userCount}</dd></div>
        </dl>
        {attention && (
          <div className="ib-portfolio-health-block" data-state={attention.state} data-testid={`workspace-attention-${workspace.id}`}>
            <p className="ib-portfolio-attention" data-state={attention.state}>
              <span className="ib-live-dot" data-state={attention.state} aria-hidden="true" />
              <span>{attention.total ? `${attention.total} open` : 'Nothing open'}</span>
              <span className="ib-portfolio-attention-health">{attention.empty ? 'No records yet' : `Health ${attention.score}%`}</span>
            </p>
            {!attention.empty && (
              <div className="ib-portfolio-health-track" aria-hidden="true">
                <span style={{ width: `${Math.max(4, Math.min(100, attention.score))}%` }} />
              </div>
            )}
          </div>
        )}
        {display.attentionSummary && (
          <p className="ib-portfolio-note" title="Workspace note"><span>{display.attentionSummary}</span></p>
        )}
      </div>

      <div className="ib-portfolio-card-footer">
        <button type="button" onClick={() => onOpenWorkspace(workspace.id)}>
          Open workspace <ChevronRight size={15} />
        </button>
      </div>

      {moreOpen && (
        <div id={`workspace-actions-${workspace.id}`} className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-white p-3 sm:grid-cols-4">
          <ActionButton className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onEditWorkspace(workspace)}>Settings</ActionButton>
          <ActionButton className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onOpenWorkspace(workspace.id, 'pack-builder')}>Generate pack</ActionButton>
          <ActionButton variant="warning" className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onArchiveWorkspace(workspace)}>Archive</ActionButton>
          <ActionButton variant="danger" className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onDeleteWorkspace(workspace)}>Delete</ActionButton>
        </div>
      )}
    </article>
  )
}
