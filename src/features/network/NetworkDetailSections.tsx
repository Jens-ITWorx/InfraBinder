import type { Asset, Contract, KnownIssue, Location, Service, Vendor } from '../../types'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import {
  IssueInline,
  MissingChecklist,
  RelationGroup,
  Section,
} from '../../components/objectDetail/ObjectDetailPrimitives'

export function IpAddressRelationContext({
  status,
  services,
  networkItems,
  assetName,
}: {
  status: string
  services: Service[]
  networkItems: string[]
  assetName?: string
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Relation context</h3>
        <Badge tone={status === 'conflict' ? 'red' : 'indigo'}>{status}</Badge>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <RelationGroup title="Services" items={services.map((item) => item.name)} tone="service" />
        <RelationGroup title="Network" items={networkItems} tone="network" />
        <RelationGroup title="Asset" items={assetName ? [assetName] : []} tone="slate" />
      </div>
    </div>
  )
}

export function NetworkRelationContext({
  assets,
  services,
  locations,
  vendors,
  contracts,
}: {
  assets: Asset[]
  services: Service[]
  locations: Location[]
  vendors: Vendor[]
  contracts: Contract[]
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Relation context</h3>
        <Badge tone="indigo">support context map</Badge>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <RelationGroup title="Assets" items={assets.map((item) => item.name)} tone="asset" />
        <RelationGroup title="Services" items={services.map((item) => item.name)} tone="service" />
        <RelationGroup title="Locations" items={locations.map((item) => item.name)} tone="place" />
        <RelationGroup title="Vendors/contracts" items={[...vendors.map((item) => item.name), ...contracts.map((item) => item.name)]} tone="people" />
      </div>
    </div>
  )
}

export function NetworkIssuesSection({ issues }: { issues: KnownIssue[] }) {
  return (
    <Section title="Known network issues">
      {issues.length ? issues.map((issue) => <IssueInline key={issue.id} issue={issue} />) : <EmptyState text="No network issues linked yet. Link recurring WiFi, VLAN or firewall problems here for faster triage." />}
    </Section>
  )
}

export function NetworkMissingInfoSection({ fields, onAddInfo }: { fields: string[]; onAddInfo: () => void }) {
  return (
    <Section title="Network missing info">
      {fields.length ? <MissingChecklist fields={fields} onAddInfo={onAddInfo} /> : <Badge tone="green">No network gaps</Badge>}
    </Section>
  )
}

export function NetworkNotesSection({ text }: { text: string }) {
  return <Section title="Notes"><p className="text-sm leading-6 text-slate-700">{text || 'No notes documented.'}</p></Section>
}
