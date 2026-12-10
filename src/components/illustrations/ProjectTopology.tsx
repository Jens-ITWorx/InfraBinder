import { Boxes, FileCheck2, Network, ServerCog } from 'lucide-react'

type ProjectTopologyProps = {
  compact?: boolean
  variant?: 'workspace' | 'operations' | 'empty'
  className?: string
}

export function ProjectTopology({ compact = false, variant = 'workspace', className = '' }: ProjectTopologyProps) {
  const CenterIcon = variant === 'operations' ? ServerCog : variant === 'empty' ? Boxes : Network

  return (
    <div className={`ib-project-topology ${compact ? 'is-compact' : ''} is-${variant} ${className}`} aria-hidden="true">
      <div className="ib-project-topology-grid" />
      <div className="ib-project-topology-orbit ib-project-topology-orbit-a" />
      <div className="ib-project-topology-orbit ib-project-topology-orbit-b" />
      <div className="ib-project-topology-path ib-project-topology-path-a"><i /></div>
      <div className="ib-project-topology-path ib-project-topology-path-b"><i /></div>
      <div className="ib-project-topology-center"><CenterIcon size={compact ? 17 : 22} /></div>
      <div className="ib-project-topology-node ib-project-topology-node-a"><ServerCog size={compact ? 11 : 14} /><span>Assets</span></div>
      <div className="ib-project-topology-node ib-project-topology-node-b"><FileCheck2 size={compact ? 11 : 14} /><span>Knowledge</span></div>
      <div className="ib-project-topology-node ib-project-topology-node-c"><span className="ib-project-topology-status" />Verified</div>
      <span className="ib-project-topology-spark spark-a" />
      <span className="ib-project-topology-spark spark-b" />
      <span className="ib-project-topology-spark spark-c" />
    </div>
  )
}
