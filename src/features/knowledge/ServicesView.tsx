import { useMemo, useState } from 'react'
import type { Contract, License, NetworkObject, Service, Vendor, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { networkTypeLabel } from '../../lib/networkUtils'
import type { ObjectFocus } from '../../lib/objectFocus'
import { useDocumentGenerator } from '../../components/documentGenerator'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { CollectionInsights } from '../../components/panels/CollectionInsights'
import {
  ActivityCard,
  AttachmentSection,
  DetailPanel,
  InfoGrid,
  ObjectRow,
  RelationGroup,
  ReviewMetadataCard,
  Section,
  SplitObjectView,
  type ObjectListGroup,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { entityActivity } from '../shared/viewHelpers'
import { useObjectFocus } from '../shared/useObjectFocus'

const reviewActions = ['Mark as reviewed', 'Mark as needs review', 'Set review interval', 'Clear review date']

type ServicesViewProps = {
  workspace: Workspace
  data: LocalFirstData
  services: Service[]
  onCreate: () => void
  onEdit: (service: Service) => void
  onArchive: (service: Service) => void
  onDelete: (service: Service) => void
  lifecycle: LifecycleHandlers<Service>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}

export function ServicesView({
  workspace,
  data,
  services,
  onCreate,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
  objectFocus,
}: ServicesViewProps) {
  const [selectedId, setSelectedId] = useState(services[0]?.id ?? '')
  const selected = services.find((service) => service.id === selectedId) ?? services[0]
  const groups = useMemo(() => serviceGroups(services), [services])
  const averageQuality = services.length ? services.reduce((sum, service) => sum + service.qualityScore, 0) / services.length : 0
  const criticalServices = services.filter((service) => service.criticality === 'critical').length
  useObjectFocus(objectFocus, services, setSelectedId)
  return (
    <SplitObjectView
      title="Services"
      description={`Business and technical service descriptions for ${workspace.name}.`}
      list={services}
      listGroups={groups}
      listSummary={`${services.length} services`}
      overview={<CollectionInsights score={averageQuality} scoreLabel="Coverage" detail="Average service documentation" totalLabel="Services" totalValue={services.length} secondaryLabel="Critical" secondaryValue={criticalServices} segments={serviceSegments(services)} />}
      emptyListText="No services documented yet."
      selectedId={selected?.id}
      getId={(service) => service.id}
      renderRow={(service) => <ObjectRow type="Service" title={service.name} meta={`${service.criticality} - ${service.owner}`} badge={service.criticality} quality={service.qualityScore} selected={service.id === selected?.id} />}
      onSelect={setSelectedId}
      onAdd={onCreate}
      detail={selected ? <ServiceDetail service={selected} data={data} onEdit={onEdit} onArchive={onArchive} onDelete={onDelete} lifecycle={lifecycle} attachmentHandlers={attachmentHandlers} /> : <EmptyState text="No services documented yet. Add services to connect assets, procedures, known issues and escalation context." action={<button type="button" className="ib-primary-button" onClick={onCreate}>Add service</button>} />}
    />
  )
}

function serviceSegments(services: Service[]) {
  return [
    { label: 'Critical', value: services.filter((service) => service.criticality === 'critical').length, tone: 'rose' as const },
    { label: 'High', value: services.filter((service) => service.criticality === 'high').length, tone: 'amber' as const },
    { label: 'Standard', value: services.filter((service) => service.criticality === 'medium' || service.criticality === 'low').length, tone: 'indigo' as const },
  ]
}

function serviceGroups(services: Service[]): ObjectListGroup<Service>[] {
  return [
    { id: 'critical', title: 'Critical services', description: 'Must be understood first for outages and handovers.', items: services.filter((service) => service.criticality === 'critical') },
    { id: 'high', title: 'High importance', description: 'Important operational services with meaningful support impact.', items: services.filter((service) => service.criticality === 'high') },
    { id: 'medium', title: 'Medium importance', description: 'Regular support services and internal dependencies.', items: services.filter((service) => service.criticality === 'medium') },
    { id: 'low', title: 'Low importance', description: 'Low-risk or informational services.', items: services.filter((service) => service.criticality === 'low') },
  ]
}

function ServiceDetail({
  service,
  data,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  service: Service
  data: LocalFirstData
  onEdit: (service: Service) => void
  onArchive: (service: Service) => void
  onDelete: (service: Service) => void
  lifecycle: LifecycleHandlers<Service>
  attachmentHandlers: AttachmentHandlers
}) {
  const vendors = data.vendors.filter((vendor) => vendor.workspaceId === service.workspaceId && vendor.linkedServiceIds.includes(service.id) && !vendor.archivedAt)
  const licenses = data.licenses.filter((license) => license.workspaceId === service.workspaceId && license.linkedServiceIds.includes(service.id) && !license.archivedAt)
  const contracts = data.contracts.filter((contract) => contract.workspaceId === service.workspaceId && contract.linkedServiceIds.includes(service.id) && !contract.archivedAt)
  const networkObjects = data.networkObjects.filter((networkObject) => networkObject.workspaceId === service.workspaceId && networkObject.linkedServiceIds.includes(service.id) && !networkObject.archivedAt)
  const openGenerator = useDocumentGenerator()
  const commercialRelations = [...vendors.map((vendor: Vendor) => `Vendor: ${vendor.name}`), ...licenses.map((license: License) => `License: ${license.name}`), ...contracts.map((contract: Contract) => `Contract: ${contract.name}`)]
  return (
    <DetailPanel title={service.name} subtitle={`${service.criticality} criticality - owner: ${service.owner}`} actions={['Generate service description', ...reviewActions, 'Edit', 'Archive', 'Delete']} actionHandlers={{ 'Generate service description': () => openGenerator({ documentType: 'service description', scope: 'service', scopeId: service.id }), 'Mark as reviewed': () => lifecycle.onMarkReviewed(service), 'Mark as needs review': () => lifecycle.onMarkNeedsReview(service), 'Set review interval': () => lifecycle.onSetReviewInterval(service), 'Clear review date': () => lifecycle.onClearReviewDate(service), Edit: () => onEdit(service), Archive: () => onArchive(service), Delete: () => onDelete(service) }}>
      <ReviewMetadataCard item={service} />
      <Section title="Purpose"><p className="text-sm leading-6 text-slate-700">{service.purpose}</p></Section>
      <InfoGrid rows={[
        ['Escalation owner', service.escalationOwner || 'Not documented'],
        ['Escalation email', service.escalationEmail || 'Not documented'],
        ['Escalation phone', service.escalationPhone || 'Not documented'],
        ['Escalation hours', service.escalationHours || 'Not documented'],
      ]} />
      <Section title="Dependencies">{service.dependencies.map((dependency) => <Badge key={dependency}>{dependency}</Badge>)}</Section>
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Relation context</h3>
          <Badge tone="indigo">support context map</Badge>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <RelationGroup title="Linked assets" items={service.assetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id)} tone="asset" />
          <RelationGroup title="Known issues" items={service.knownIssueIds.map((id) => data.knownIssues.find((issue) => issue.id === id)?.title ?? id)} tone="amber" />
          <RelationGroup title="Procedures" items={service.procedureIds.map((id) => data.procedures.find((procedure) => procedure.id === id)?.title ?? id)} tone="knowledge" />
          <RelationGroup title="Network objects" items={networkObjects.map((networkObject: NetworkObject) => `${networkTypeLabel(networkObject.networkType)}: ${networkObject.name}`)} tone="network" />
          <RelationGroup title="Vendors/licenses/contracts" items={commercialRelations} tone="people" />
        </div>
      </section>
      <Section title="Escalation"><p className="text-sm leading-6 text-slate-700">{service.escalation || service.notes || 'No escalation notes documented.'}</p></Section>
      <AttachmentSection workspace={data.workspaces.find((item) => item.id === service.workspaceId) ?? data.workspaces[0]} data={data} linkedObjectType="service" linkedObjectId={service.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, service.id)} />
    </DetailPanel>
  )
}
