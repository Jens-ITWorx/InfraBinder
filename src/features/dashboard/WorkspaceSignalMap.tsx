import { ArrowUpRight, BookOpenCheck, Boxes, MapPinned, ServerCog } from 'lucide-react'
import type { ViewId, ScopedWorkspaceData } from '../../types/appContracts'

type WorkspaceSignalMapProps = {
  workspaceName: string
  scoped: ScopedWorkspaceData
  healthScore: number
  attentionCount: number
  setView: (view: ViewId) => void
}

export function WorkspaceSignalMap({ workspaceName, scoped, healthScore, attentionCount, setView }: WorkspaceSignalMapProps) {
  const assetServiceLinks = scoped.assets.reduce((total, asset) => total + asset.serviceIds.length, 0)
  const runbookLinks = scoped.procedures.reduce((total, procedure) => total + procedure.relatedAssetIds.length + procedure.relatedServiceIds.length, 0)
  const criticalServices = scoped.services.filter((service) => service.criticality === 'high' || service.criticality === 'critical').length
  const nodes = [
    { id: 'sites', label: 'Sites', value: scoped.sites.length, detail: `${scoped.locations.length} mapped ${plural(scoped.locations.length, 'location')}`, icon: MapPinned, view: 'sites' as ViewId },
    { id: 'assets', label: 'Assets', value: scoped.assets.length, detail: `${assetServiceLinks} service ${plural(assetServiceLinks, 'link')}`, icon: Boxes, view: 'assets' as ViewId },
    { id: 'services', label: 'Services', value: scoped.services.length, detail: `${criticalServices} high-priority`, icon: ServerCog, view: 'services' as ViewId },
    { id: 'runbooks', label: 'Runbooks', value: scoped.procedures.length, detail: `${runbookLinks} resource ${plural(runbookLinks, 'link')}`, icon: BookOpenCheck, view: 'procedures' as ViewId },
  ]
  const healthTone = healthScore >= 85 && attentionCount === 0 ? 'is-healthy' : healthScore >= 70 ? 'is-watch' : 'is-attention'

  return (
    <section className="ib-signal-map" aria-labelledby="workspace-signal-map-title">
      <header className="ib-signal-map-header">
        <div>
          <div className="ib-kicker">Documented relationships</div>
          <h2 id="workspace-signal-map-title">Operational map</h2>
          <p>Open a node to move directly into that infrastructure layer.</p>
        </div>
        <span className={`ib-signal-map-status ${healthTone}`}>
          <span aria-hidden="true" />
          {`${attentionCount} action ${plural(attentionCount, 'item')}`}
        </span>
      </header>

      <div className="ib-signal-map-stage">
        <div className="ib-signal-map-grid" aria-hidden="true" />
        {nodes.map((node) => (
          <span key={`line-${node.id}`} className={`ib-signal-map-line is-${node.id}`} aria-hidden="true"><i /></span>
        ))}
        <div className={`ib-signal-map-core ${healthTone}`} role="img" aria-label={`${workspaceName}: ${healthScore}% workspace health`}>
          <span className="ib-signal-map-core-ring" aria-hidden="true" />
          <strong>{healthScore}%</strong>
          <span>health</span>
        </div>
        {nodes.map((node) => {
          const Icon = node.icon
          return (
            <button
              key={node.id}
              type="button"
              className={`ib-signal-map-node is-${node.id}`}
              onClick={() => setView(node.view)}
              aria-label={`Open ${node.label.toLowerCase()}: ${node.value}. ${node.detail}`}
            >
              <span className="ib-signal-map-node-icon"><Icon size={16} /></span>
              <span className="ib-signal-map-node-copy">
                <span><strong>{node.value}</strong> {node.label}</span>
                <small>{node.detail}</small>
              </span>
              <ArrowUpRight className="ib-signal-map-node-arrow" size={14} aria-hidden="true" />
            </button>
          )
        })}
      </div>

      <footer className="ib-signal-map-footer">
        <span><strong>{assetServiceLinks}</strong> asset-to-service links</span>
        <span><strong>{runbookLinks}</strong> runbook relationships</span>
      </footer>
    </section>
  )
}

function plural(count: number, singular: string) {
  return count === 1 ? singular : `${singular}s`
}
