import type { Asset, KnownIssue, Procedure, Service, Tag } from '../../types'
import { InfoHint } from '../../components/panels/InfoHint'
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

export function AssetQualityCard({ asset }: { asset: Asset; services: Service[]; procedures: Procedure[]; issues: KnownIssue[] }) {
  const qualityTone = asset.missingFields.length ? 'amber' : 'green'
  // Service, procedure and issue counts are shown once, under Related context.
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center gap-1.5">
        <div className="ib-micro">Documentation status</div>
        <InfoHint label="About documentation status" text="Coverage includes identity, network location, service ownership and linked support procedures for this asset." />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span className="text-base text-slate-950">{asset.missingFields.length ? 'Needs attention' : 'Ready for support'}</span>
        <Badge tone={qualityTone}>{asset.missingFields.length ? `${asset.missingFields.length} ${asset.missingFields.length === 1 ? "gap" : "gaps"}` : 'Complete'}</Badge>
      </div>
    </div>
  )
}
