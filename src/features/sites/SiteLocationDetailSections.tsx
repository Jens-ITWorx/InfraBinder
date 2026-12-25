import type { Asset, KnownIssue, NetworkObject, Procedure, Rack, Service } from '../../types'
import { networkTypeLabel } from '../../lib/networkUtils'
import { Badge, type BadgeTone } from '../../components/panels/StatusBadge'
import { Section } from '../../components/objectDetail/ObjectDetailPrimitives'

export function SiteLocationNotesSection({ title, text, emptyText }: { title?: string; text: string; emptyText: string }) {
  return (
    <Section title={title ?? 'Notes'}>
      <p className="text-sm leading-6 text-slate-700">{text || emptyText}</p>
    </Section>
  )
}

function BadgeListSection<T extends { id: string }>({
  title,
  items,
  emptyText,
  tone,
  emptyTone,
  renderLabel,
}: {
  title: string
  items: T[]
  emptyText: string
  tone: BadgeTone
  emptyTone?: BadgeTone
  renderLabel: (item: T) => string
}) {
  const visibleItems = items.slice(0, 6)
  const hiddenItems = items.slice(6)
  return (
    <Section title={title}>
      {items.length
        ? <><div className="flex flex-wrap gap-1.5">{visibleItems.map((item) => <Badge key={item.id} tone={tone}>{renderLabel(item)}</Badge>)}</div>{!!hiddenItems.length && <details><summary className="cursor-pointer text-xs font-medium text-indigo-600">Show {hiddenItems.length} more</summary><div className="mt-2 flex flex-wrap gap-1.5">{hiddenItems.map((item) => <Badge key={item.id} tone={tone}>{renderLabel(item)}</Badge>)}</div></details>}</>
        : <Badge tone={emptyTone}>{emptyText}</Badge>}
    </Section>
  )
}

export function LocationsSection({ locations }: { locations: Array<{ id: string; name: string }> }) {
  return <BadgeListSection title="Locations" items={locations} emptyText="No locations linked" tone="place" renderLabel={(location) => location.name} />
}

export function LinkedAssetsSection({ assets }: { assets: Asset[] }) {
  return <BadgeListSection title="Linked assets" items={assets} emptyText="No assets linked" tone="asset" renderLabel={(asset) => asset.name} />
}

export function LinkedServicesSection({ services }: { services: Service[] }) {
  return <BadgeListSection title="Linked services" items={services} emptyText="No services linked" tone="service" renderLabel={(service) => service.name} />
}

export function KnownIssuesSection({ issues }: { issues: KnownIssue[] }) {
  return <BadgeListSection title="Known issues" items={issues} emptyText="No known issues" tone="amber" emptyTone="green" renderLabel={(issue) => issue.title} />
}

export function ProceduresSection({ procedures }: { procedures: Procedure[] }) {
  return <BadgeListSection title="Procedures" items={procedures} emptyText="No procedures linked" tone="knowledge" renderLabel={(procedure) => procedure.title} />
}

export function NetworkObjectsSection({ networkObjects }: { networkObjects: NetworkObject[] }) {
  return (
    <Section title="Network objects">
      {networkObjects.length
        ? networkObjects.map((networkObject) => <Badge key={networkObject.id} tone="blue">{networkTypeLabel(networkObject.networkType)}: {networkObject.name}</Badge>)
        : <Badge>No network objects linked</Badge>}
    </Section>
  )
}

export function RacksSection({ racks }: { racks: Rack[] }) {
  return <BadgeListSection title="Racks" items={racks} emptyText="No racks linked" tone="indigo" renderLabel={(rack) => `${rack.name} (${rack.heightU}U)`} />
}
