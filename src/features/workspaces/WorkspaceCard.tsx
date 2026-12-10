import { useState } from 'react'
import { Building2, ChevronRight, FlaskConical, Home, MoreHorizontal, StickyNote } from 'lucide-react'
import type { Workspace } from '../../types'
import type { ViewId } from '../../types/appContracts'
import { ActionButton } from '../../components/panels/FeatureCard'
import { workspaceCardDisplay } from './workspaceDisplay'

export function WorkspaceCard({
  workspace,
  counts,
  onOpenWorkspace,
  onEditWorkspace,
  onArchiveWorkspace,
  onDeleteWorkspace,
}: {
  workspace: Workspace
  counts: { siteCount: number; userCount: number; assetCount: number; serviceCount: number }
  onOpenWorkspace: (id: string, view?: ViewId) => void
  onEditWorkspace: (workspace: Workspace) => void
  onArchiveWorkspace: (workspace: Workspace) => void
  onDeleteWorkspace: (workspace: Workspace) => void
}) {
  const [moreOpen, setMoreOpen] = useState(false)
  const display = workspaceCardDisplay(workspace)
  const Icon = workspace.type === 'lab' ? FlaskConical : workspace.type === 'internal' ? Home : Building2

  return (
    <article className="ib-workspace-card ib-portfolio-card" data-workspace-type={workspace.type} aria-labelledby={`workspace-name-${workspace.id}`}>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="ib-portfolio-icon">
              <Icon size={19} strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <span className="ib-portfolio-type">{display.typeLabel}</span>
              <h2 id={`workspace-name-${workspace.id}`}>{display.name}</h2>
            </div>
          </div>
          <button type="button" className="grid min-h-11 min-w-11 place-items-center rounded-md text-[#777587] hover:bg-[#f4f2fd]" onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen} aria-controls={`workspace-actions-${workspace.id}`} aria-label={`More actions for ${display.name}`}>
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
        {display.attentionSummary && (
          <p className="ib-portfolio-note"><StickyNote size={15} aria-hidden="true" /><span>{display.attentionSummary}</span></p>
        )}
      </div>

      <div className="ib-portfolio-card-footer">
        <button type="button" onClick={() => onOpenWorkspace(workspace.id)}>
          Open workspace <ChevronRight size={15} />
        </button>
      </div>

      {moreOpen && (
        <div id={`workspace-actions-${workspace.id}`} className="grid grid-cols-2 gap-2 border-t border-[#e4e2eb] bg-white p-3 sm:grid-cols-4">
          <ActionButton className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onEditWorkspace(workspace)}>Settings</ActionButton>
          <ActionButton className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onOpenWorkspace(workspace.id, 'pack-builder')}>Generate pack</ActionButton>
          <ActionButton variant="warning" className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onArchiveWorkspace(workspace)}>Archive</ActionButton>
          <ActionButton variant="danger" className="min-h-11 px-2 py-1.5 text-xs" onClick={() => onDeleteWorkspace(workspace)}>Delete</ActionButton>
        </div>
      )}
    </article>
  )
}
