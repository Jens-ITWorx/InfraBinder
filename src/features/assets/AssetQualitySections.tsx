import type { Asset, KnownIssue, Procedure, Service, Tag } from '../../types'
import { Badge } from '../../components/panels/StatusBadge'

export function AssetTagChipList({ tagIds = [], tags }: { tagIds?: string[]; tags: Tag[] }) {
  const selected = tagIds.map((id) => tags.find((tag) => tag.id === id)).filter(Boolean) as Tag[]
  if (!selected.length) {
    return <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">No tags assigned yet.</div>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {selected.map((tag) => <Badge key={tag.id} tone={tag.variant ?? 'slate'}>{tag.name}</Badge>)}
    </div>
  )
}

export function AssetQualityCard({ asset, services, procedures, issues }: { asset: Asset; services: Service[]; procedures: Procedure[]; issues: KnownIssue[] }) {
  const qualityTone = asset.missingFields.length ? 'amber' : 'green'
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Documentation status</div>
          <div className="mt-2 flex items-center gap-3">
            <span className="text-lg font-semibold text-slate-950">{asset.missingFields.length ? 'Needs attention' : 'Ready for support'}</span>
            <Badge tone={qualityTone}>{asset.missingFields.length ? `${asset.missingFields.length} gaps` : 'Complete'}</Badge>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Coverage includes identity, network location, service ownership and linked support procedures for this asset.
          </p>
        </div>
        <div className="grid min-w-48 grid-cols-3 gap-2 text-center">
          <MiniMetric label="Services" value={services.length} />
          <MiniMetric label="Procedures" value={procedures.length} />
          <MiniMetric label="Issues" value={issues.length} />
        </div>
      </div>
    </div>
  )
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <div className="font-mono text-lg font-semibold text-slate-950">{value}</div>
      <div className="text-xs font-medium text-slate-500">{label}</div>
    </div>
  )
}
