import { FileText, Network, Server, ShieldCheck } from 'lucide-react'

type InfrastructureConstellationProps = {
  compact?: boolean
}

export function InfrastructureConstellation({ compact = false }: InfrastructureConstellationProps) {
  return (
    <div className={`ib-constellation ${compact ? 'ib-constellation-compact' : ''}`} aria-hidden="true">
      <div className="ib-constellation-grid" />
      <div className="ib-constellation-glow" />
      <div className="ib-constellation-link ib-constellation-link-a"><i /></div>
      <div className="ib-constellation-link ib-constellation-link-b"><i /></div>
      <div className="ib-constellation-link ib-constellation-link-c"><i /></div>
      <div className="ib-constellation-link ib-constellation-link-d"><i /></div>
      <div className="ib-constellation-core">
        <span className="ib-constellation-core-ring" />
        <span className="ib-constellation-core-icon"><Network size={compact ? 18 : 22} /></span>
        <span className="ib-constellation-core-label">Workspace</span>
      </div>
      <div className="ib-constellation-node ib-constellation-node-server">
        <Server size={compact ? 14 : 16} />
        <span>Assets</span>
      </div>
      <div className="ib-constellation-node ib-constellation-node-docs">
        <FileText size={compact ? 14 : 16} />
        <span>Knowledge</span>
      </div>
      <div className="ib-constellation-node ib-constellation-node-trust">
        <ShieldCheck size={compact ? 14 : 16} />
        <span>Verified</span>
      </div>
      <span className="ib-constellation-pulse ib-constellation-pulse-a" />
      <span className="ib-constellation-pulse ib-constellation-pulse-b" />
      <span className="ib-constellation-pulse ib-constellation-pulse-c" />
    </div>
  )
}
