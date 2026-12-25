import type { License, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { buildRenewalItems, licenseTypeLabel, renewalLabel } from '../../lib/vendors'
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

export function LicenseCard({
  license,
  focused = false,
  data,
  workspace,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  license: License
  focused?: boolean
  data: LocalFirstData
  workspace: Workspace
  onEdit: (license: License) => void
  onArchive: (license: License) => void
  onDelete: (license: License) => void
  lifecycle: LifecycleHandlers<License>
  attachmentHandlers: AttachmentHandlers
}) {
  const renewal = buildRenewalItems(data, workspace.id).find((item) => item.objectId === license.id)
  return (
    <FeatureCard focused={focused}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-950">{license.name}</h2>
          <p className="mt-1 text-sm text-slate-500">{licenseTypeLabel(license.licenseType)} - {license.productName}</p>
        </div>
        <Badge tone={renewal?.state === 'expired' ? 'red' : renewal?.state === 'within_30' || renewal?.state === 'within_90' ? 'amber' : 'green'}>{renewal ? renewalLabel(renewal.state) : 'No renewal date'}</Badge>
      </div>
      <InfoGrid rows={[
        ['Vendor', data.vendors.find((vendor) => vendor.id === license.vendorId)?.name ?? 'Not linked'],
        ['Seats', license.seatCount ? String(license.seatCount) : 'Not seat based'],
        ['Renewal', license.renewalDate || 'Not scheduled'],
        ['Expiry', license.expiryDate || 'Not documented'],
        ['Portal', license.portalUrl || 'Not documented'],
        ['License location', license.licenseLocation || 'Reference missing'],
        ...costInfoRows(license),
      ]} />
      <ReviewMetadataCard item={license} />
      <Section title="Scope">
        {[...license.assignedUserIds.map((id) => data.users.find((user) => user.id === id)?.displayName ?? id), ...license.linkedAssetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id), ...license.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id)].map((item) => <Badge key={item} tone="indigo">{item}</Badge>)}
      </Section>
      <Section title="Notes"><p className="whitespace-pre-line text-sm leading-6 text-slate-700">{[license.notes, license.costNotes].filter(Boolean).join('\n') || 'No notes documented.'}</p></Section>
      <AttachmentSection workspace={workspace} data={data} linkedObjectType="license" linkedObjectId={license.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, license.id)} />
      <CardActions onReviewed={() => lifecycle.onMarkReviewed(license)} onNeedsReview={() => lifecycle.onMarkNeedsReview(license)} onEdit={() => onEdit(license)} onArchive={() => onArchive(license)} onDelete={() => onDelete(license)} />
    </FeatureCard>
  )
}
