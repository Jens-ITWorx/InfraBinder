import type { Contract, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { buildContractDocumentStatus, buildRenewalItems, contractTypeLabel, renewalLabel } from '../../lib/vendors'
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

export function ContractCard({
  contract,
  focused = false,
  data,
  workspace,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  contract: Contract
  focused?: boolean
  data: LocalFirstData
  workspace: Workspace
  onEdit: (contract: Contract) => void
  onArchive: (contract: Contract) => void
  onDelete: (contract: Contract) => void
  lifecycle: LifecycleHandlers<Contract>
  attachmentHandlers: AttachmentHandlers
}) {
  const renewal = buildRenewalItems(data, workspace.id).find((item) => item.objectId === contract.id)
  const documentStatus = buildContractDocumentStatus(contract, data)
  return (
    <FeatureCard focused={focused}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-950">{contract.name}</h2>
          <p className="mt-1 text-sm text-slate-500">{contractTypeLabel(contract.contractType)} contract</p>
        </div>
        <Badge tone={renewal?.state === 'expired' ? 'red' : renewal?.state === 'within_30' || renewal?.state === 'within_90' ? 'amber' : 'green'}>{renewal ? renewalLabel(renewal.state) : 'No renewal date'}</Badge>
      </div>
      <InfoGrid rows={[
        ['Vendor', data.vendors.find((vendor) => vendor.id === contract.vendorId)?.name ?? 'Not linked'],
        ['Start', contract.startDate || 'Missing'],
        ['End', contract.endDate || 'Missing'],
        ['Renewal', contract.renewalDate || 'Not scheduled'],
        ['Support level', contract.supportLevel || 'Not documented'],
        ['Escalation contact', contract.escalationContactName || 'Not documented'],
        ['Escalation email', contract.escalationContactEmail || 'Not documented'],
        ['Escalation phone', contract.escalationContactPhone || 'Not documented'],
        ['Escalation window', contract.escalationWindow || 'Not documented'],
        ['Document status', documentStatus.label],
        ['Document files', documentStatus.fileNames.join(', ') || 'None linked'],
        ['Attachment references', contract.documentAttachmentIds.length ? `${contract.documentAttachmentIds.length} linked` : 'None linked'],
        ...costInfoRows(contract),
      ]} />
      <ReviewMetadataCard item={contract} />
      <Section title="SLA notes"><p className="text-sm leading-6 text-slate-700">{contract.slaNotes || 'No SLA notes documented.'}</p></Section>
      <Section title="Escalation instructions"><p className="text-sm leading-6 text-slate-700">{contract.escalationInstructions || 'No escalation instructions documented.'}</p></Section>
      <Section title="Relations">
        {[...contract.linkedAssetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id), ...contract.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id)].map((item) => <Badge key={item} tone="indigo">{item}</Badge>)}
      </Section>
      <Section title="Notes"><p className="whitespace-pre-line text-sm leading-6 text-slate-700">{[contract.notes, contract.contactNotes].filter(Boolean).join('\n') || 'No notes documented.'}</p></Section>
      <AttachmentSection workspace={workspace} data={data} linkedObjectType="contract" linkedObjectId={contract.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, contract.id)} />
      <CardActions onReviewed={() => lifecycle.onMarkReviewed(contract)} onNeedsReview={() => lifecycle.onMarkNeedsReview(contract)} onEdit={() => onEdit(contract)} onArchive={() => onArchive(contract)} onDelete={() => onDelete(contract)} />
    </FeatureCard>
  )
}
