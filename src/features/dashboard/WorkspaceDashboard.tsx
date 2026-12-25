import { BackupNavigation } from '../shared/backupNavigation'
import { Fragment, useContext, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { motionAllowed } from '../../theme/theme'
import { ArrowUpRight, CalendarClock, ChevronRight, ClipboardCheck, DatabaseBackup, Download, FileQuestion, History, Inbox, Network, Paperclip, ShieldCheck, X, type LucideIcon } from 'lucide-react'
import { DomainMark } from '../../components/domain/DomainMark'
import { recordIdentity, type RecordType } from '../../components/domain/domains'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AppSettings } from '../../lib/settings'
import type { ViewId, ScopedWorkspaceData } from '../../types/appContracts'
import type { Workspace } from '../../types'
import { buildAttentionModel, type AttentionLane, type AttentionLaneId, type AttentionModel } from '../../lib/attention'
import type { ObjectFocus } from '../../lib/objectFocus'
import { AnimatedFigure } from '../../components/panels/AnimatedFigure'
import { filterAuditEventsForWorkspace } from '../../lib/lifecycle'
import { formatRelativeTime } from './dashboardCalculations'
import { buildRelationshipMap, type Lens, type LensId, type MapNodeId, type RelationshipMap } from './relationshipMap'
import './workspaceDashboard.css'

type WorkspaceDashboardProps = {
  workspace: Workspace
  data: LocalFirstData
  scoped: ScopedWorkspaceData
  settings: AppSettings
  setView: (view: ViewId) => void
  attachmentsSection: ReactNode
  /** The app-level model for this workspace; rebuilt here only when absent or for another workspace. */
  attention?: AttentionModel | null
  onOpenObject?: (focus: ObjectFocus) => void
}

const chain: MapNodeId[] = ['capture', 'sites', 'locations', 'assets', 'services', 'procedures']
const branches: { node: MapNodeId; under: MapNodeId }[] = [
  { node: 'network', under: 'assets' },
  { node: 'commercial', under: 'services' },
  { node: 'knownIssues', under: 'procedures' },
]
/** Each layer wears the icon and hue its records have everywhere else. */
const nodeRecords: Record<MapNodeId, RecordType> = {
  capture: 'Capture Note',
  sites: 'Site',
  locations: 'Location',
  assets: 'Asset',
  services: 'Service',
  procedures: 'Procedure',
  network: 'Network',
  commercial: 'Vendor',
  knownIssues: 'Known Issue',
}
const laneIcons: Record<AttentionLaneId, LucideIcon> = {
  review: ClipboardCheck,
  documentation: FileQuestion,
  backup: DatabaseBackup,
  renewals: CalendarClock,
  network: Network,
  capture: Inbox,
  integrity: ShieldCheck,
  attachments: Paperclip,
}
const lensOrder: LensId[] = ['review', 'documentation', 'network', 'renewals', 'capture']
/** Position along the chain (branches share their parent's step) for the lens wave delay. */
const waveIndex = (node: MapNodeId) => {
  const branch = branches.find((item) => item.node === node)
  return chain.indexOf(branch ? branch.under : node) + (branch ? 1 : 0)
}

export function WorkspaceDashboard({ workspace, data, settings, setView, attachmentsSection, attention: shared, onOpenObject }: WorkspaceDashboardProps) {
  const attention = useMemo(
    () => (shared && shared.workspaceId === workspace.id ? shared : buildAttentionModel(data, workspace.id, settings)),
    [shared, data, workspace.id, settings],
  )
  const map = useMemo(() => {
    const result = buildRelationshipMap(data, workspace.id, attention)
    const review = result.lenses.find((item) => item.id === 'review')
    if (review) {
      const priority = ['overdue', 'due_soon', 'recently_changed', 'never_reviewed']
      const ranks = new Map(attention.inputs.reviewIssues.map((issue) => [issue.entityId, priority.indexOf(issue.category) >>> 0]))
      review.items.sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity))
    }
    return result
  }, [data, workspace.id, attention])
  const allActivity = useMemo(() => filterAuditEventsForWorkspace(data.auditEvents ?? [], workspace.id), [data.auditEvents, workspace.id])
  const activity = useMemo(() => allActivity.slice(0, 20), [allActivity])
  const [lensId, setLensId] = useState<LensId | null>(null)
  const [selected, setSelected] = useState<MapNodeId | null>(null)
  const [hovered, setHovered] = useState<MapNodeId | null>(null)
  const [activityOpen, setActivityOpen] = useState(false)
  const attachmentPanel = useRef<HTMLDivElement>(null)
  const inspector = useRef<HTMLElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const lenses = lensOrder.map((id) => map.lenses.find((lens) => lens.id === id)!).filter(Boolean)
  const lens = lenses.find((item) => item.id === lensId) ?? null

  useEffect(() => {
    const panel = inspector.current
    if (!panel) return
    if (!selected && !lensId) {
      if (returnTo.current?.isConnected) returnTo.current.focus()
      returnTo.current = null
      return
    }
    if (!window.matchMedia('(max-width: 900px)').matches) return
    const trigger = document.activeElement
    if (trigger instanceof HTMLElement && trigger.matches('.ib-map-node, .ib-lens')) returnTo.current = trigger
    panel.focus({ preventScroll: true })
    panel.scrollIntoView({ block: 'nearest', behavior: motionAllowed() ? 'smooth' : 'instant' })
  }, [selected, lensId])

  useEffect(() => {
    setLensId(null)
    setSelected(null)
  }, [workspace.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (activityOpen || target?.closest('input, textarea, select, [contenteditable="true"], dialog, [role="dialog"]')) return
      if (event.key === 'Escape' && (lensId || selected)) {
        setLensId(null)
        setSelected(null)
        return
      }
      const index = Number(event.key) - 1
      if (Number.isInteger(index) && index >= 0 && index < lenses.length) {
        event.preventDefault()
        setSelected(null)
        setLensId((current) => (current === lenses[index].id ? null : lenses[index].id))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lensId, selected, lenses, activityOpen])

  const backupNavigation = useContext(BackupNavigation)
  const openLane = (lane: AttentionLane) => {
    if (lane.id === 'backup') return backupNavigation.open()
    if (lane.id === 'attachments') {
      attachmentPanel.current?.scrollIntoView({ block: 'start' })
      attachmentPanel.current?.focus({ preventScroll: true })
      return
    }
    const matchingLens = lenses.find((item) => item.id === lane.id)
    if (matchingLens) {
      setSelected(null)
      setLensId(matchingLens.id)
    } else {
      setView(lane.target)
    }
  }

  return (
    <section className="ib-overview" data-lens={lensId ?? 'none'}>
      <header className="ib-page-header ib-hero" data-state={attention.empty ? 'empty' : attention.state}>
        <div className="ib-hero-copy">
          <div className="ib-overview-eyebrow">
            <span className="first-letter:uppercase">{workspace.type ? `${workspace.type} workspace` : 'Workspace'}</span>
          </div>
          <h1 className="ib-overview-title">{workspace.name}</h1>
          {workspace.description ? <p className="ib-hero-lead">{workspace.description}</p> : null}
        </div>
        {!attention.empty && <HealthInstrument score={attention.score} state={attention.state} open={attention.total} />}
        <div className="ib-overview-actions">
          <button
            type="button"
            className="ib-secondary-button"
            onClick={() => setActivityOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={activityOpen}
          >
            <History size={14} /> Activity
          </button>
          <button type="button" className="ib-secondary-button" onClick={() => setView('import-export')}><Download size={14} /> Export workspace</button>
        </div>
      </header>

      <section className="ib-frame ib-map" aria-labelledby="relationship-map-title" data-active={Boolean(lensId || selected)}>
        <div className="ib-map-head">
          <div className="ib-section-heading">
            <span className="ib-section-index">01 /</span>
            <h2 id="relationship-map-title">Relationship map</h2>
          </div>
          <div className="ib-lens-bar" role="toolbar" aria-label="Focus lens">
            {lenses.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className="ib-lens"
                aria-pressed={lensId === item.id}
                data-empty={item.count === 0}
                onClick={() => { setSelected(null); setLensId(lensId === item.id ? null : item.id) }}
                title={`Lens: ${item.label} (key ${index + 1})`}
              >
                <kbd aria-hidden="true">{index + 1}</kbd>
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </button>
            ))}
          </div>
        </div>

        <RelationshipStage
          map={map}
          lens={lens}
          selected={selected}
          onSelect={(node) => setSelected(selected === node ? null : node)}
          onHover={setHovered}
          readout={attention.empty && !lens && !hovered && !selected ? (
            <div className="ib-map-readout ib-map-empty" data-testid="overview-empty">
              <p>
                <strong>Nothing documented yet.</strong> Start with a site, place locations in it and add the assets they hold;
                each layer fills in as you go. Unsorted notes can go to the capture inbox first.
              </p>
              <div className="ib-map-empty-actions">
                <button type="button" className="ib-primary-button" onClick={() => setView('sites')}>Add a site</button>
                <button type="button" className="ib-secondary-button" onClick={() => setView('capture-inbox')}>Open capture inbox</button>
              </div>
            </div>
          ) : (
            <div className="ib-map-readout">
              <p className="ib-map-caption" aria-live="polite" data-idle={!(lens || hovered || selected)}>
                {captionFor(map, lens, hovered ?? selected)}
              </p>
              <ul className="ib-map-legend" aria-label="Line legend">
                <li data-kind="link"><i aria-hidden="true" />Covered</li>
                <li data-kind="gap"><i aria-hidden="true" />With gaps</li>
                <li data-kind="intake"><i aria-hidden="true" />Intake</li>
              </ul>
            </div>
          )}
        />
      </section>

      <div className="ib-overview-lower">
        <section ref={inspector} tabIndex={-1} className="ib-frame ib-attention" aria-labelledby="attention-title" data-active={Boolean(lens || selected)}>
          {selected ? (
            <NodeInspector key={`node-${selected}`} map={map} node={selected} lens={lens} onClose={() => setSelected(null)} onSelectNode={setSelected} setView={setView} onOpenObject={onOpenObject} />
          ) : lens ? (
            <LensInspector key={`lens-${lens.id}`} lens={lens} map={map} onClose={() => setLensId(null)} setView={setView} onOpenObject={onOpenObject} />
          ) : (
            <AttentionSummary attention={attention} onOpenLane={openLane} />
          )}
        </section>

      </div>

      <div className="mt-4" ref={attachmentPanel} role="region" aria-label="Workspace attachments" tabIndex={-1}>{attachmentsSection}</div>

      {activityOpen && <ActivityDrawer activity={activity} total={allActivity.length} onClose={() => setActivityOpen(false)} />}
    </section>
  )
}

const healthWords: Record<AttentionModel['state'], string> = { calm: 'In order', watch: 'Worth a look', attention: 'Needs attention' }
const TICKS = 40

/** A quiet dial: forty hairline ticks on a 270° arc, lit up to the health score in the state's colour. */
function HealthInstrument({ score, state, open }: { score: number; state: AttentionModel['state']; open: number }) {
  const lit = Math.round((Math.max(0, Math.min(100, score)) / 100) * TICKS)
  return (
    <div className="ib-instrument" data-state={state} role="img" aria-label={`Health ${score}%, ${healthWords[state].toLowerCase()}, ${open} open`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {Array.from({ length: TICKS }, (_, index) => {
          const angle = ((135 + (index * 270) / (TICKS - 1)) * Math.PI) / 180
          const [inner, outer] = index % 5 === 0 ? [36, 46] : [39, 46]
          return (
            <line
              key={index}
              x1={50 + inner * Math.cos(angle)}
              y1={50 + inner * Math.sin(angle)}
              x2={50 + outer * Math.cos(angle)}
              y2={50 + outer * Math.sin(angle)}
              data-lit={index < lit}
              style={{ '--ib-tick': index } as CSSProperties}
            />
          )
        })}
      </svg>
      <div className="ib-instrument-readout" aria-hidden="true">
        <strong className="ib-figure"><AnimatedFigure value={score} /><small>%</small></strong>
        <span>Health</span>
      </div>
      <div className="ib-instrument-note" aria-hidden="true">
        <span className="ib-instrument-state">{healthWords[state]}</span>
        <span>{open} open {open === 1 ? 'finding' : 'findings'}</span>
      </div>
    </div>
  )
}

function captionFor(map: RelationshipMap, lens: Lens | null, focus: MapNodeId | null) {
  if (focus) {
    const node = map.nodes[focus]
    return `${node.label} · ${node.facts.join(' · ')}`
  }
  if (lens) {
    const onMap = lens.count - (lens.perNode.elsewhere ?? 0)
    if (!lens.count) return `${lens.label}: nothing open in this workspace.`
    return `${lens.label}: ${lens.count} open · ${onMap} on the map${lens.perNode.elsewhere ? ` · ${lens.perNode.elsewhere} on people or the workspace record` : ''}. Esc clears the lens.`
  }
  return 'Hover or select a layer to inspect its links. Keys 1–5 switch the focus lens; Esc clears.'
}

/** The colour each layer's records wear, so a beam fades from one layer's hue into the next. */
const hueOf = (node: MapNodeId) => {
  const domain = recordIdentity[nodeRecords[node]].domain
  return domain === 'core' ? 'var(--ib-primary)' : `var(--ib-hue-${domain})`
}
const beam = (from: MapNodeId, to: MapNodeId) => ({ '--ib-from': hueOf(from), '--ib-to': hueOf(to) }) as CSSProperties

function RelationshipStage({ map, lens, selected, onSelect, onHover, readout }: {
  readout: ReactNode
  map: RelationshipMap
  lens: Lens | null
  selected: MapNodeId | null
  onSelect: (node: MapNodeId) => void
  onHover: (node: MapNodeId | null) => void
}) {
  const edge = (from: MapNodeId, to: MapNodeId) => map.edges.find((item) => item.from === from && item.to === to)
  const touched = (node: MapNodeId) => !lens || (lens.perNode[node] ?? 0) > 0
  const column = (node: MapNodeId) => chain.indexOf(node) * 2 + 1

  return (
    <div className="ib-map-stage" onMouseLeave={() => onHover(null)}>
      {/* The readout uses the space under the first three layers, where no branch hangs. */}
      <div className="ib-map-readout-slot" style={{ gridColumn: '1 / 7', gridRow: '2 / 4' }}>{readout}</div>
      {chain.map((nodeId, index) => {
        const next = chain[index + 1]
        const link = next ? edge(nodeId, next) : undefined
        return (
          <Fragment key={nodeId}>
            <MapNodeButton
              map={map}
              node={nodeId}
              lens={lens}
              selected={selected === nodeId}
              dimmed={!touched(nodeId)}
              style={{ gridColumn: column(nodeId), gridRow: 1 }}
              onSelect={onSelect}
              onHover={onHover}
            />
            {link && (
              <span
                className="ib-map-edge"
                data-linked={selected === nodeId || selected === next}
                data-kind={link.kind}
                data-gap={link.kind === 'link' && link.covered < link.total}
                data-dimmed={Boolean(lens) && !(touched(nodeId) || touched(next))}
                style={{ gridColumn: column(nodeId) + 1, gridRow: 1, ...beam(nodeId, next) }}
                title={link.kind === 'intake' ? `${link.links} ${link.label}` : `${link.links} ${link.label} · ${link.covered} of ${link.total} ${map.nodes[next].label.toLowerCase()} covered`}
              >
                <i aria-hidden="true" />
                <small>{link.kind === 'intake' ? link.links : `${link.covered}/${link.total}`}</small>
              </span>
            )}
          </Fragment>
        )
      })}
      {branches.map(({ node, under }) => {
        const link = edge(under, node)
        return (
          <Fragment key={node}>
            {link && (
              <span
                className="ib-map-edge is-vertical"
                data-linked={selected === node || selected === under}
                data-kind={link.kind}
                data-gap={link.covered < link.total}
                data-dimmed={Boolean(lens) && !(touched(node) || touched(under))}
                style={{ gridColumn: column(under), gridRow: 2, ...beam(under, node) }}
                title={`${link.links} ${link.label} · ${link.covered} of ${link.total} covered`}
              >
                <i aria-hidden="true" />
                <small>{`${link.covered}/${link.total}`}</small>
              </span>
            )}
            <MapNodeButton
              map={map}
              node={node}
              lens={lens}
              selected={selected === node}
              dimmed={!touched(node)}
              style={{ gridColumn: column(under), gridRow: 3 }}
              onSelect={onSelect}
              onHover={onHover}
            />
          </Fragment>
        )
      })}
    </div>
  )
}

function MapNodeButton({ map, node, lens, selected, dimmed, style, onSelect, onHover }: {
  map: RelationshipMap
  node: MapNodeId
  lens: Lens | null
  selected: boolean
  dimmed: boolean
  style: CSSProperties
  onSelect: (node: MapNodeId) => void
  onHover: (node: MapNodeId | null) => void
}) {
  const item = map.nodes[node]
  const hits = lens?.perNode[node] ?? 0
  const record = nodeRecords[node]
  return (
    <button
      type="button"
      className="ib-map-node"
      data-node={node}
      data-domain={recordIdentity[record].domain}
      data-dimmed={dimmed}
      aria-pressed={selected}
      style={style}
      onClick={() => onSelect(node)}
      onMouseEnter={() => onHover(node)}
      onFocus={() => onHover(node)}
      onBlur={() => onHover(null)}
      aria-label={`${item.label}: ${item.count} ${item.unit}${hits ? `, ${hits} in the ${lens?.label} lens` : ''}`}
    >
      <span className="ib-map-node-head">
        <span className="ib-map-node-name">{item.label}</span>
        {hits > 0 && <span key={lens?.id} className="ib-map-node-hits" style={{ '--ib-wave-index': waveIndex(node) } as CSSProperties}>{hits}</span>}
      </span>
      <span className="ib-map-node-body">
        <strong className="ib-figure"><AnimatedFigure value={item.count} /></strong>
        <DomainMark type={record} size="sm" />
      </span>
    </button>
  )
}

function AttentionSummary({ attention, onOpenLane }: { attention: ReturnType<typeof buildAttentionModel>; onOpenLane: (lane: AttentionLane) => void }) {
  const [showAll, setShowAll] = useState(false)
  const quiet = attention.lanes.filter((lane) => !lane.actionable)
  return (
    <>
      <div className="ib-attention-head">
        <div className="ib-section-heading">
          <span className="ib-section-index">02 /</span>
          <h2 id="attention-title">Needs attention</h2>
        </div>
        <span className="ib-attention-total" title={`Open findings across all checks · workspace health ${attention.score}%`}>
          {attention.total ? <><AnimatedFigure value={attention.total} /> open</> : 'nothing open'}
        </span>
      </div>

      {attention.actionableLanes.length ? (
        <ul className="ib-lane-list">
          {attention.actionableLanes.map((lane) => <LaneRow key={lane.id} lane={lane} onOpen={onOpenLane} />)}
        </ul>
      ) : (
        <p className="ib-empty-line">Every check is in order. New findings appear here as soon as data changes.</p>
      )}

      {quiet.length > 0 && (
        <>
          <button type="button" className="ib-lane-toggle" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Hide checks without findings' : `${quiet.length} checks without findings`}
          </button>
          {showAll && <ul className="ib-lane-list is-quiet">{quiet.map((lane) => <LaneRow key={lane.id} lane={lane} onOpen={onOpenLane} />)}</ul>}
        </>
      )}
    </>
  )
}

/** Backup and integrity are checked for the whole local store, so they show in every workspace. */
const BROWSER_WIDE_LANES = new Set(['backup', 'integrity'])

function LaneRow({ lane, onOpen }: { lane: AttentionLane; onOpen: (lane: AttentionLane) => void }) {
  const LaneIcon = laneIcons[lane.id]
  return (
    <li>
      <button type="button" className="ib-lane" data-severity={lane.severity} title={lane.recommendedAction} onClick={() => onOpen(lane)}>
        <span className="ib-lane-mark" aria-hidden="true"><LaneIcon size={16} strokeWidth={1.7} /></span>
        <span className="ib-lane-copy">
          <span className="ib-lane-label">
            {lane.label}
            {BROWSER_WIDE_LANES.has(lane.id) && <span className="ib-lane-scope" title="Checked across every workspace in this browser, not only this one">all workspaces</span>}
          </span>
          <span className="ib-lane-summary">{lane.summary}</span>
        </span>
        <span className="ib-lane-count">{lane.actionable ? <AnimatedFigure value={lane.count} /> : lane.severity === 'info' ? 'Info' : 'In order'}</span>
        <ChevronRight size={15} className="ib-lane-arrow" aria-hidden="true" />
      </button>
    </li>
  )
}

function LensInspector({ lens, map, onClose, setView, onOpenObject }: { lens: Lens; map: RelationshipMap; onClose: () => void; setView: (view: ViewId) => void; onOpenObject?: (focus: ObjectFocus) => void }) {
  return (
    <div className="ib-inspector">
      <div className="ib-attention-head">
        <div className="ib-section-heading">
          <span className="ib-section-index">02 /</span>
          <h2 id="attention-title">Lens · {lens.label}</h2>
        </div>
        <button type="button" className="ib-icon-button" onClick={onClose} aria-label="Clear lens (Esc)" title="Clear lens (Esc)"><X size={15} /></button>
      </div>
      <p className="ib-inspector-meta">{lens.count} open · {Object.entries(lens.perNode).map(([node, count]) => `${count} ${node === 'elsewhere' ? 'elsewhere' : map.nodes[node as MapNodeId].label.toLowerCase()}`).join(' · ') || 'nothing open'}</p>
      {lens.items.length ? (
        <ul className="ib-inspector-list">
          {lens.items.map((item) => (
            <li key={`${item.node}-${item.id}`}>
              <InspectorRow type={item.focus?.objectType} title={item.title} detail={item.detail} focus={item.focus} onOpenObject={onOpenObject} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="ib-empty-line">Nothing open for this lens in this workspace.</p>
      )}
      <button type="button" className="ib-secondary-button mt-auto self-start" onClick={() => setView(lens.target)}>Open full list <ArrowUpRight size={14} /></button>
    </div>
  )
}

function NodeInspector({ map, node, lens, onClose, onSelectNode, setView, onOpenObject }: { map: RelationshipMap; node: MapNodeId; lens: Lens | null; onClose: () => void; onSelectNode: (node: MapNodeId) => void; setView: (view: ViewId) => void; onOpenObject?: (focus: ObjectFocus) => void }) {
  const item = map.nodes[node]
  const links = map.edges.filter((edge) => edge.from === node || edge.to === node)
  const items = lens?.items.filter((entry) => entry.node === node) ?? []
  return (
    <div className="ib-inspector">
      <div className="ib-attention-head">
        <div className="ib-section-heading">
          <DomainMark type={nodeRecords[node]} size="sm" />
          <h2 id="attention-title">{item.label}</h2>
        </div>
        <button type="button" className="ib-icon-button" onClick={onClose} aria-label="Close inspector (Esc)" title="Close inspector (Esc)"><X size={15} /></button>
      </div>
      <p className="ib-inspector-meta"><span className="ib-figure text-2xl">{item.count}</span> {item.unit}</p>
      <ul className="ib-inspector-list">
        {item.facts.map((fact) => <li key={fact}><span className="ib-inspector-row"><span className="ib-inspector-title">{fact}</span></span></li>)}
        {links.map((edge) => {
          const other = edge.from === node ? edge.to : edge.from
          return (
            <li key={`${edge.from}-${edge.to}`}>
              <button type="button" className="ib-inspector-row is-link" onClick={() => onSelectNode(other)} aria-label={`Inspect ${map.nodes[other].label}`}>
                <span className="ib-inspector-title">{map.nodes[other].label}</span>
                <span className="ib-inspector-detail">
                  {edge.kind === 'intake' ? `${edge.links} ${edge.label}` : `${edge.links} ${edge.label} · ${edge.covered} of ${edge.total} covered`}
                </span>
                <ArrowUpRight size={13} className="ib-inspector-arrow" aria-hidden="true" />
              </button>
            </li>
          )
        })}
        {items.map((entry) => (
          <li key={entry.id} data-lens-item="true">
            <InspectorRow title={entry.title} detail={`${lens?.label} · ${entry.detail}`} focus={entry.focus} onOpenObject={onOpenObject} />
          </li>
        ))}
      </ul>
      <button type="button" className="ib-secondary-button mt-auto self-start" onClick={() => setView(item.target)}>Open {item.label} <ArrowUpRight size={14} /></button>
    </div>
  )
}

function ActivityDrawer({ activity, total, onClose }: { activity: ReturnType<typeof filterAuditEventsForWorkspace>; total: number; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const [closing, setClosing] = useState(false)
  // Plays the slide-out before unmounting; with motion off it closes at once.
  const requestClose = useCallback(() => {
    if (!motionAllowed()) onClose()
    else setClosing(true)
  }, [onClose])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        requestClose()
        return
      }
      if (event.key !== 'Tab' || !panel.current) return
      // Keep focus inside the drawer while it is open.
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      } else if (!panel.current.contains(document.activeElement)) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [requestClose])

  return (
    <div className="ib-drawer-backdrop" data-closing={closing} onClick={requestClose}>
      <aside
        ref={panel}
        className="ib-drawer ib-frame"
        data-closing={closing}
        role="dialog"
        aria-modal="true"
        aria-labelledby="activity-title"
        onClick={(event) => event.stopPropagation()}
        onAnimationEnd={(event) => { if (closing && event.target === event.currentTarget) onClose() }}
      >
        <div className="ib-attention-head">
          <div className="ib-section-heading">
            <span className="ib-section-index">03 /</span>
            <h2 id="activity-title">Recent activity</h2>
          </div>
          <button ref={closeButton} type="button" className="ib-icon-button" onClick={requestClose} aria-label="Close activity (Esc)" title="Close (Esc)"><X size={15} /></button>
        </div>
        {activity.length ? (
          <ol className="ib-activity-list">
            {activity.map((event) => (
              <li key={event.id}>
                <span className="ib-activity-action">{event.action.replace(/_/g, ' ')}</span>
                <span className="ib-activity-summary">{event.summary}</span>
                <time dateTime={event.timestamp}>{formatRelativeTime(event.timestamp)}</time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="ib-empty-line">No changes recorded yet. Activity starts with the first saved change in this workspace.</p>
        )}
        {total > activity.length && <p className="ib-review-more">Latest {activity.length} of {total} recorded changes · the full log is part of the workspace export</p>}
      </aside>
    </div>
  )
}

/** A lens or inspector row: opens the record when it has one, otherwise stays plain text. */
function InspectorRow({ title, detail, focus, type, onOpenObject }: { type?: RecordType; title: string; detail: string; focus?: ObjectFocus; onOpenObject?: (focus: ObjectFocus) => void }) {
  if (!focus || !onOpenObject) {
    return (
      <span className="ib-inspector-row">
        {type && <DomainMark type={type} size="sm" />}
        <span className="ib-inspector-title">{title}</span>
        <span className="ib-inspector-detail">{detail}</span>
      </span>
    )
  }
  return (
    <button type="button" className="ib-inspector-row is-link" onClick={() => onOpenObject(focus)} aria-label={`Open ${title}: ${detail}`}>
      {type && <DomainMark type={type} size="sm" />}
      <span className="ib-inspector-title">{title}</span>
      <span className="ib-inspector-detail">{detail}</span>
      <ArrowUpRight size={13} className="ib-inspector-arrow" aria-hidden="true" />
    </button>
  )
}
