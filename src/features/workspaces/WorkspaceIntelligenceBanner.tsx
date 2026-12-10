import { ArrowUpRight, Boxes, FileCheck2 } from 'lucide-react'
import { InfrastructureConstellation } from '../../components/illustrations/InfrastructureConstellation'

type WorkspaceIntelligenceBannerProps = {
  workspaceCount: number
  documentedObjectCount: number
}

export function WorkspaceIntelligenceBanner({ workspaceCount, documentedObjectCount }: WorkspaceIntelligenceBannerProps) {
  return (
    <section className="ib-intelligence-banner mb-5" aria-label="Infrastructure knowledge overview">
      <div className="ib-intelligence-copy">
        <div className="ib-kicker mb-2">Connected operational context</div>
        <h2>From scattered infrastructure facts to usable knowledge.</h2>
        <p>Every environment keeps assets, services and documentation connected—ready for support, review and handover.</p>
        <div className="ib-intelligence-stats">
          <span><Boxes size={15} /><strong>{workspaceCount}</strong> environments</span>
          <span><FileCheck2 size={15} /><strong>{documentedObjectCount}</strong> documented objects</span>
          <span className="ib-intelligence-live"><i /> Local-first <ArrowUpRight size={13} /></span>
        </div>
      </div>
      <InfrastructureConstellation compact />
    </section>
  )
}
