import type { Asset, KnownIssue, NetworkObject, Procedure, Rack, RackUnit, Service } from '../../types'
import { networkTypeLabel } from '../../lib/networkUtils'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import {
  IssueInline,
  MissingChecklist,
  RelationGroup,
  Section,
} from '../../components/objectDetail/ObjectDetailPrimitives'

export function AssetRelationshipOverview({
  services,
  procedures,
  issues,
  siteName,
  locationName,
}: {
  services: Service[]
  procedures: Procedure[]
  issues: KnownIssue[]
  siteName: string
  locationName: string
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-900">Related context</h3>
      <div className="grid gap-3 lg:grid-cols-2">
        <RelationGroup title="Location path" items={[siteName, locationName]} tone="slate" />
        <RelationGroup title="Services" items={services.map((service) => service.name)} tone="service" />
        <RelationGroup title="Procedures" items={procedures.map((procedure) => procedure.title)} tone="knowledge" />
        <RelationGroup title="Known issues" items={issues.map((issue) => issue.title)} tone="amber" />
      </div>
    </section>
  )
}

export function AssetNetworkContext({ networkObjects }: { networkObjects: NetworkObject[] }) {
  return (
    <Section title="Network context">
      {networkObjects.length
        ? networkObjects.map((item) => <Badge key={item.id} tone="network">{networkTypeLabel(item.networkType)}: {item.name}{item.cidr ? ` (${item.cidr})` : item.vlanId ? ` (VLAN ${item.vlanId})` : ''}</Badge>)
        : <Badge>No network objects linked yet</Badge>}
    </Section>
  )
}

export function AssetRackContext({
  rackUnit,
  rack,
  assetName,
}: {
  rackUnit?: RackUnit
  rack?: Rack
  assetName: string
}) {
  return (
    <Section title="Rack context">
      {rackUnit ? <Badge tone="network">{rack?.name ?? 'Unknown rack'} U{rackUnit.unit}: {rackUnit.label || assetName}</Badge> : <Badge>No rack position documented</Badge>}
    </Section>
  )
}

export function AssetCommercialContext({ items }: { items: string[] }) {
  return (
    <Section title="Vendors, licenses and contracts">
      {items.length
        ? items.map((item) => <Badge key={item} tone="indigo">{item}</Badge>)
        : <Badge>No commercial/support metadata linked</Badge>}
    </Section>
  )
}

export function AssetKnownIssuesSection({ issues }: { issues: KnownIssue[] }) {
  return (
    <Section title="Known Issues">
      {issues.length
        ? issues.map((issue) => <IssueInline key={issue.id} issue={issue} />)
        : <EmptyState text="No known issues documented yet. Add recurring problems here so support does not start from zero next time." />}
    </Section>
  )
}

export function AssetMissingInfoSection({ asset, onAddInfo }: { asset: Asset; onAddInfo: () => void }) {
  return (
    <Section title="Missing Info">
      {asset.missingFields.length ? <MissingChecklist fields={asset.missingFields} onAddInfo={onAddInfo} /> : <Badge tone="green">Complete</Badge>}
    </Section>
  )
}
