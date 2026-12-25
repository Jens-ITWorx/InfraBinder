import { scopedStorageName } from '../../lib/browserStorageScope'
import { useMemo, useRef, useState } from 'react'
import { BookOpen, Plus, Search } from 'lucide-react'
import type { LocalFirstData } from '../../types/dataContracts'
import type { Workspace } from '../../types'
import type { ViewId } from '../../types/appContracts'
import { ActionButton } from '../../components/panels/FeatureCard'
import { WorkspaceCard } from './WorkspaceCard'
import { buildAttentionModel } from '../../lib/attention'
import type { AppSettings } from '../../lib/settings'
import { EmptyState } from '../../components/panels/EmptyState'
import { buildPortfolioInventory, workspaceCardDisplay } from './workspaceDisplay'
import './workspacePortfolio.css'

type WorkspacesOverviewProps = {
  activeId: string
  data: LocalFirstData
  settings?: AppSettings
  onOpenWorkspace: (id: string, view?: ViewId) => void
  onCreateWorkspace: () => void
  onEditWorkspace: (workspace: Workspace) => void
  onArchiveWorkspace: (workspace: Workspace) => void
  onDeleteWorkspace: (workspace: Workspace) => void
  onOpenTemplates: () => void
}

export function WorkspacesOverview({
  activeId,
  data,
  settings,
  onOpenWorkspace,
  onCreateWorkspace,
  onEditWorkspace,
  onArchiveWorkspace,
  onDeleteWorkspace,
  onOpenTemplates,
}: WorkspacesOverviewProps) {
  const [query, setQuery] = useState('')
  const filterInput = useRef<HTMLInputElement>(null)
  const [sort, setSort] = useState('default')
  const [compact, setCompact] = useState(false)
  const pinKey = scopedStorageName('infrabinder-pinned-workspaces')
  const [pins, setPins] = useState<string[]>(() => {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem(pinKey) ?? '[]')
      return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []
    } catch { return [] }
  })
  const togglePin = (id: string) => {
    const next = pins.includes(id) ? pins.filter(pin => pin !== id) : [...pins, id]
    setPins(next)
    try { localStorage.setItem(pinKey, JSON.stringify(next)) } catch { /* Session-only when storage is unavailable. */ }
  }
  const workspaces = useMemo(() => data.workspaces
    .filter((workspace) => !workspace.archivedAt)
    .sort((a, b) => workspacePriority(a) - workspacePriority(b) || a.name.localeCompare(b.name)), [data.workspaces])
  const searchTerm = query.trim().toLocaleLowerCase()
  const matchingWorkspaces = workspaces.filter((workspace) => {
    const { name, typeLabel, description } = workspaceCardDisplay(workspace)
    return [name, typeLabel, description].some((field) => field.toLocaleLowerCase().includes(searchTerm))
  })
  const { countsByWorkspace, totals } = useMemo(() => buildPortfolioInventory(data, workspaces), [data, workspaces])
  // Same model as the status strip and overview, one per workspace.
  const attentionByWorkspace = useMemo(
    () => new Map(data.workspaces.filter((workspace) => !workspace.archivedAt).map((workspace) => [workspace.id, buildAttentionModel(data, workspace.id, settings ?? {})])),
    [data, settings],
  )
  matchingWorkspaces.sort((a, b) => {
    const priority = Number(pins.includes(b.id)) - Number(pins.includes(a.id))
    if (priority) return priority
    if (sort === 'name') return a.name.localeCompare(b.name)
    const left = attentionByWorkspace.get(a.id)!
    const right = attentionByWorkspace.get(b.id)!
    if (sort === 'attention') return right.total - left.total
    if (sort === 'health') return (left.empty ? 101 : left.score) - (right.empty ? 101 : right.score)
    return 0
  })
  return (
    <section>
      <header className="ib-page-header ib-portfolio-header">
        <div>
          <h1>Workspaces</h1>
          <p>Choose an environment to manage its infrastructure and documentation.</p>
          <div className="flex flex-wrap gap-2">
            <ActionButton variant="primary" onClick={onCreateWorkspace}><Plus size={15} /> Create workspace</ActionButton>
            <ActionButton onClick={onOpenTemplates}><BookOpen size={15} /> Create from template</ActionButton>
          </div>
        </div>
        <dl className="ib-portfolio-totals" aria-label="Inventory across active workspaces">
          <div><dt>Sites</dt><dd>{totals.siteCount}</dd></div>
          <div><dt>Assets</dt><dd>{totals.assetCount}</dd></div>
          <div><dt>Services</dt><dd>{totals.serviceCount}</dd></div>
        </dl>
      </header>
      {workspaces.length > 0 && (
        <div className="ib-portfolio-tools">
          <span role="status">{searchTerm ? `${matchingWorkspaces.length} of ${workspaces.length} workspaces` : `${workspaces.length} active ${workspaces.length === 1 ? 'workspace' : 'workspaces'}`}</span>
          <select className="ib-shell-select min-h-10 px-2" aria-label="Sort workspaces" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="default">Default order</option>
            <option value="name">Name A–Z</option>
            <option value="attention">Most open items</option>
            <option value="health">Lowest health</option>
          </select>
          <button type="button" className="ib-secondary-button" aria-pressed={compact} onClick={() => setCompact(!compact)}>Compact view</button>
          <label><Search size={16} aria-hidden="true" /><input ref={filterInput} type="search" aria-label="Filter workspaces" placeholder="Filter workspaces" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        </div>
      )}
      <div className={compact ? "ib-compact-workspaces" : "ib-card-grid"}>
        {matchingWorkspaces.map((workspace) => (
          <WorkspaceCard
            key={workspace.id}
            active={workspace.id === activeId}
            pinned={pins.includes(workspace.id)}
            onPin={() => togglePin(workspace.id)}
            workspace={workspace}
            counts={countsByWorkspace.get(workspace.id)!}
            attention={attentionByWorkspace.get(workspace.id) ?? null}
            onOpenWorkspace={onOpenWorkspace}
            onEditWorkspace={onEditWorkspace}
            onArchiveWorkspace={onArchiveWorkspace}
            onDeleteWorkspace={onDeleteWorkspace}
          />
        ))}
      </div>
      {!matchingWorkspaces.length && workspaces.length > 0 && (
        <EmptyState title="No matching workspaces" text="Try another name, description or workspace type." action={<ActionButton onClick={() => {
          setQuery('')
          filterInput.current?.focus()
        }}>Clear filter</ActionButton>} />
      )}
      {!workspaces.length && (
        <EmptyState
          title="No active workspaces yet"
          text="Create a clean environment from scratch or start with a proven infrastructure template. Archived workspaces remain available in Archive Center."
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              <ActionButton onClick={onOpenTemplates}><BookOpen size={15} /> Browse templates</ActionButton>
              <ActionButton variant="primary" onClick={onCreateWorkspace}><Plus size={15} /> Create workspace</ActionButton>
            </div>
          )}
        />
      )}
    </section>
  )
}

function workspacePriority(workspace: Workspace) {
  if (workspace.id === 'ws-homelab') return 0
  if (workspace.type === 'customer') return 1
  if (workspace.type === 'internal') return 2
  return 3
}
