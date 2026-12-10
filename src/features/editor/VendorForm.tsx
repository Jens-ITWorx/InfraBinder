import { useState } from 'react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { Vendor, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { hasValidationErrors, validateVendorDraft, type FormValidationResult } from '../../lib/forms'
import { contractTypeLabel, vendorTypeLabel, vendorTypeOptions } from '../../lib/vendors'
import { FormShell } from './EditorFormShell'

export function VendorForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Vendor; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (vendor: Vendor) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Vendor>(() => item ?? {
    id: `vendor-${workspace.id}-${Date.now()}`,
    workspaceId: workspace.id,
    name: '',
    vendorType: 'service_provider',
    website: '',
    supportUrl: '',
    supportEmail: '',
    supportPhone: '',
    supportContactName: '',
    supportContactRole: '',
    supportHours: '',
    escalationPath: '',
    accountReference: '',
    credentialLocation: '',
    notes: '',
    costEstimate: undefined,
    currency: '',
    billingCycle: '',
    costCenter: '',
    budgetOwner: '',
    linkedAssetIds: [],
    linkedServiceIds: [],
    linkedContractIds: [],
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Vendor>>>()
  const submit = () => {
    const result = validateVendorDraft(draft, data, workspace.id)
    setValidation(result)
    if (hasValidationErrors(result)) return
    if (Object.keys(result.warnings).length && JSON.stringify(validation?.warnings ?? {}) !== JSON.stringify(result.warnings)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Vendor)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create vendor' : `Edit ${item?.name ?? 'vendor'}`} description={`Vendor metadata for ${workspace.name}. Store references only, no credentials or license keys.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectInput label="Vendor type" value={draft.vendorType} onChange={(vendorType) => setDraft({ ...draft, vendorType: vendorType as Vendor['vendorType'] })} options={vendorTypeOptions.map((type) => [type, vendorTypeLabel(type)])} />
        <TextInput label="Website" value={draft.website} error={validation?.errors.website} onChange={(website) => setDraft({ ...draft, website })} />
        <TextInput label="Support URL" value={draft.supportUrl} error={validation?.errors.supportUrl} onChange={(supportUrl) => setDraft({ ...draft, supportUrl })} />
        <TextInput label="Support email" value={draft.supportEmail} error={validation?.errors.supportEmail} onChange={(supportEmail) => setDraft({ ...draft, supportEmail })} />
        <TextInput label="Support phone" value={draft.supportPhone} error={validation?.errors.supportPhone} onChange={(supportPhone) => setDraft({ ...draft, supportPhone })} />
        <TextInput label="Support contact name" value={draft.supportContactName ?? ''} error={validation?.errors.supportContactName} onChange={(supportContactName) => setDraft({ ...draft, supportContactName })} />
        <TextInput label="Support contact role" value={draft.supportContactRole ?? ''} error={validation?.errors.supportContactRole} onChange={(supportContactRole) => setDraft({ ...draft, supportContactRole })} />
        <TextInput label="Support hours" value={draft.supportHours ?? ''} error={validation?.errors.supportHours} onChange={(supportHours) => setDraft({ ...draft, supportHours })} />
        <TextInput label="Account reference" value={draft.accountReference} error={validation?.errors.accountReference} onChange={(accountReference) => setDraft({ ...draft, accountReference })} />
        <TextInput label="Credential location reference" value={draft.credentialLocation} error={validation?.errors.credentialLocation} onChange={(credentialLocation) => setDraft({ ...draft, credentialLocation })} />
        <TextInput label="Cost estimate" type="number" value={draft.costEstimate === undefined ? '' : String(draft.costEstimate)} error={validation?.errors.costEstimate} onChange={(costEstimate) => setDraft({ ...draft, costEstimate: costEstimate === '' ? undefined : Number(costEstimate) })} />
        <TextInput label="Currency" value={draft.currency ?? ''} error={validation?.errors.currency} onChange={(currency) => setDraft({ ...draft, currency })} />
        <TextInput label="Billing cycle" value={draft.billingCycle ?? ''} error={validation?.errors.billingCycle} onChange={(billingCycle) => setDraft({ ...draft, billingCycle })} />
        <TextInput label="Cost center" value={draft.costCenter ?? ''} error={validation?.errors.costCenter} onChange={(costCenter) => setDraft({ ...draft, costCenter })} />
        <TextInput label="Budget owner" value={draft.budgetOwner ?? ''} error={validation?.errors.budgetOwner} onChange={(budgetOwner) => setDraft({ ...draft, budgetOwner })} />
      </div>
      <TextAreaInput label="Escalation path" value={draft.escalationPath ?? ''} error={validation?.errors.escalationPath} onChange={(escalationPath) => setDraft({ ...draft, escalationPath })} />
      <div className="grid gap-4 xl:grid-cols-3">
        <RelationSelector label="Linked assets" selectedIds={draft.linkedAssetIds} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link hardware this vendor supports." onChange={(linkedAssetIds) => setDraft({ ...draft, linkedAssetIds })} />
        <RelationSelector label="Linked services" selectedIds={draft.linkedServiceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link services this vendor supports." onChange={(linkedServiceIds) => setDraft({ ...draft, linkedServiceIds })} />
        <RelationSelector label="Linked contracts" selectedIds={draft.linkedContractIds} options={scoped.contracts.map((contract) => ({ id: contract.id, label: contract.name, meta: contractTypeLabel(contract.contractType) }))} emptyText="No contracts linked yet. Link support or subscription agreements." onChange={(linkedContractIds) => setDraft({ ...draft, linkedContractIds })} />
      </div>
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
