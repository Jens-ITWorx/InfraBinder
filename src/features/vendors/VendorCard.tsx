import type { Vendor, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { vendorTypeLabel } from '../../lib/vendors'
import { Badge } from '../../components/panels/StatusBadge'
import { FeatureCard } from '../../components/panels/FeatureCard'
import {
  ActivityCard,
  AttachmentSection,
  CardActions,
  InfoGrid,
  ReviewMetadataCard,
  Section,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import { entityActivity } from '../shared/viewHelpers'
import { costInfoRows } from './VendorCommercialHelpers'

export function VendorCard({
  vendor,
  focused = false,
  data,
  workspace,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  vendor: Vendor
  focused?: boolean
  data: LocalFirstData
  workspace: Workspace
  onEdit: (vendor: Vendor) => void
  onArchive: (vendor: Vendor) => void
  onDelete: (vendor: Vendor) => void
  lifecycle: LifecycleHandlers<Vendor>
  attachmentHandlers: AttachmentHandlers
}) {
  const contracts = data.contracts.filter((contract) => contract.vendorId === vendor.id && !contract.archivedAt)
  const detailRows: [string, string][] = [
    ['Support role', vendor.supportContactRole || 'Not documented'],
    ['Support hours', vendor.supportHours || 'Not documented'],
    ['Account reference', vendor.accountReference || 'Not documented'],
    ['Credential location', vendor.credentialLocation || 'Reference missing'],
    ...costInfoRows(vendor),
  ]
  return (
    <FeatureCard focused={focused}>
      <div className="min-w-0" data-vendor-card={vendor.name}>
        <h2 className="text-lg font-semibold text-slate-950">{vendor.name}</h2>
        <p className="mt-1 text-sm text-slate-500">{vendorTypeLabel(vendor.vendorType)} vendor</p>
        <InfoGrid rows={[
          ['Support URL', vendor.supportUrl || 'Not documented'],
          ['Support email', vendor.supportEmail || 'Not documented'],
          ['Support phone', vendor.supportPhone || 'Not documented'],
          ['Support contact', vendor.supportContactName || 'Not documented'],
        ]} />
        <details className="ib-more-details">
          <summary>{detailRows.length} more fields · role, hours, account, credentials and cost</summary>
          <InfoGrid rows={detailRows} />
        </details>
      </div>
      <Section title="Escalation path"><p className="text-sm leading-6 text-slate-700">{vendor.escalationPath || 'No escalation path documented.'}</p></Section>
      <ReviewMetadataCard item={vendor} />
      <Section title="Relation context">
        {[...vendor.linkedAssetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id), ...vendor.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id), ...contracts.map((contract) => contract.name)].map((item) => <Badge key={item} tone="indigo">{item}</Badge>)}
      </Section>
      <Section title="Notes"><p className="text-sm leading-6 text-slate-700">{vendor.notes || 'No vendor notes documented.'}</p></Section>
      <AttachmentSection workspace={workspace} data={data} linkedObjectType="vendor" linkedObjectId={vendor.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, vendor.id)} />
      <CardActions onReviewed={() => lifecycle.onMarkReviewed(vendor)} onNeedsReview={() => lifecycle.onMarkNeedsReview(vendor)} onEdit={() => onEdit(vendor)} onArchive={() => onArchive(vendor)} onDelete={() => onDelete(vendor)} />
    </FeatureCard>
  )
}
