import { useState } from 'react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { Contract, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { attachmentCategoryLabel } from '../../lib/attachments'
import { hasValidationErrors, validateContractDraft, type FormValidationResult } from '../../lib/forms'
import { contractTypeLabel, contractTypeOptions } from '../../lib/vendors'
import { FormShell } from './EditorFormShell'

export function ContractForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Contract; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (contract: Contract) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Contract>(() => item ?? {
    id: `contract-${workspace.id}-${Date.now()}`,
    workspaceId: workspace.id,
    name: '',
    vendorId: scoped.vendors[0]?.id ?? '',
    contractType: 'support',
    startDate: '',
    endDate: '',
    renewalDate: '',
    supportLevel: '',
    slaNotes: '',
    contactNotes: '',
    escalationContactName: '',
    escalationContactEmail: '',
    escalationContactPhone: '',
    escalationWindow: '',
    escalationInstructions: '',
    costEstimate: undefined,
    currency: '',
    billingCycle: '',
    costCenter: '',
    budgetOwner: '',
    documentAttachmentIds: [],
    linkedAssetIds: [],
    linkedServiceIds: [],
    notes: '',
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Contract>>>()
  const contractAttachments = scoped.attachments.filter((attachment) => attachment.category === 'contract' || attachment.linkedObjectType === 'contract')
  const submit = () => {
    const result = validateContractDraft(draft, data, workspace.id)
    setValidation(result)
    if (hasValidationErrors(result)) return
    if (Object.keys(result.warnings).length && JSON.stringify(validation?.warnings ?? {}) !== JSON.stringify(result.warnings)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Contract)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create contract' : `Edit ${item?.name ?? 'contract'}`} description={`Contract metadata for ${workspace.name}. Link services, assets and local evidence without storing sensitive access data.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectInput label="Vendor" value={draft.vendorId ?? ''} onChange={(vendorId) => setDraft({ ...draft, vendorId })} options={[['', 'No vendor linked'], ...scoped.vendors.map((vendor) => [vendor.id, vendor.name] as [string, string])]} />
        <SelectInput label="Contract type" value={draft.contractType} onChange={(contractType) => setDraft({ ...draft, contractType: contractType as Contract['contractType'] })} options={contractTypeOptions.map((type) => [type, contractTypeLabel(type)])} />
        <TextInput label="Support level" value={draft.supportLevel} error={validation?.errors.supportLevel} onChange={(supportLevel) => setDraft({ ...draft, supportLevel })} />
        <TextInput label="Escalation contact name" value={draft.escalationContactName ?? ''} error={validation?.errors.escalationContactName} onChange={(escalationContactName) => setDraft({ ...draft, escalationContactName })} />
        <TextInput label="Escalation contact email" value={draft.escalationContactEmail ?? ''} error={validation?.errors.escalationContactEmail} onChange={(escalationContactEmail) => setDraft({ ...draft, escalationContactEmail })} />
        <TextInput label="Escalation contact phone" value={draft.escalationContactPhone ?? ''} error={validation?.errors.escalationContactPhone} onChange={(escalationContactPhone) => setDraft({ ...draft, escalationContactPhone })} />
        <TextInput label="Escalation window" value={draft.escalationWindow ?? ''} error={validation?.errors.escalationWindow} onChange={(escalationWindow) => setDraft({ ...draft, escalationWindow })} />
        <TextInput label="Start date" type="date" value={draft.startDate} error={validation?.errors.startDate} onChange={(startDate) => setDraft({ ...draft, startDate })} />
        <TextInput label="End date" type="date" value={draft.endDate} error={validation?.errors.endDate} onChange={(endDate) => setDraft({ ...draft, endDate })} />
        <TextInput label="Renewal date" type="date" value={draft.renewalDate} error={validation?.errors.renewalDate} onChange={(renewalDate) => setDraft({ ...draft, renewalDate })} />
        <TextInput label="Cost estimate" type="number" value={draft.costEstimate === undefined ? '' : String(draft.costEstimate)} error={validation?.errors.costEstimate} onChange={(costEstimate) => setDraft({ ...draft, costEstimate: costEstimate === '' ? undefined : Number(costEstimate) })} />
        <TextInput label="Currency" value={draft.currency ?? ''} error={validation?.errors.currency} onChange={(currency) => setDraft({ ...draft, currency })} />
        <TextInput label="Billing cycle" value={draft.billingCycle ?? ''} error={validation?.errors.billingCycle} onChange={(billingCycle) => setDraft({ ...draft, billingCycle })} />
        <TextInput label="Cost center" value={draft.costCenter ?? ''} error={validation?.errors.costCenter} onChange={(costCenter) => setDraft({ ...draft, costCenter })} />
        <TextInput label="Budget owner" value={draft.budgetOwner ?? ''} error={validation?.errors.budgetOwner} onChange={(budgetOwner) => setDraft({ ...draft, budgetOwner })} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <RelationSelector label="Linked assets" selectedIds={draft.linkedAssetIds} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link covered infrastructure." onChange={(linkedAssetIds) => setDraft({ ...draft, linkedAssetIds })} />
        <RelationSelector label="Linked services" selectedIds={draft.linkedServiceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link supported services." onChange={(linkedServiceIds) => setDraft({ ...draft, linkedServiceIds })} />
        <RelationSelector label="Contract attachments" selectedIds={draft.documentAttachmentIds} options={contractAttachments.map((attachment) => ({ id: attachment.id, label: attachment.fileName, meta: attachmentCategoryLabel(attachment.category) }))} emptyText="No contract attachments linked yet. Add evidence on the contract detail card after saving." onChange={(documentAttachmentIds) => setDraft({ ...draft, documentAttachmentIds })} />
      </div>
      <TextAreaInput label="SLA notes" value={draft.slaNotes} error={validation?.errors.slaNotes} onChange={(slaNotes) => setDraft({ ...draft, slaNotes })} />
      <TextAreaInput label="Contact notes" value={draft.contactNotes} error={validation?.errors.contactNotes} onChange={(contactNotes) => setDraft({ ...draft, contactNotes })} />
      <TextAreaInput label="Escalation instructions" value={draft.escalationInstructions ?? ''} error={validation?.errors.escalationInstructions} onChange={(escalationInstructions) => setDraft({ ...draft, escalationInstructions })} />
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
