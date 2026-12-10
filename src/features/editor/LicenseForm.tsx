import { useState } from 'react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { License, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { hasValidationErrors, validateLicenseDraft, type FormValidationResult } from '../../lib/forms'
import { licenseTypeLabel, licenseTypeOptions } from '../../lib/vendors'
import { FormShell } from './EditorFormShell'

export function LicenseForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: License; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (license: License) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<License>(() => item ?? {
    id: `license-${workspace.id}-${Date.now()}`,
    workspaceId: workspace.id,
    name: '',
    vendorId: scoped.vendors[0]?.id ?? '',
    licenseType: 'subscription',
    productName: '',
    seatCount: 0,
    assignedUserIds: [],
    linkedAssetIds: [],
    linkedServiceIds: [],
    renewalDate: '',
    expiryDate: '',
    costNotes: '',
    costEstimate: undefined,
    currency: '',
    billingCycle: '',
    costCenter: '',
    budgetOwner: '',
    portalUrl: '',
    licenseLocation: '',
    notes: '',
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<License>>>()
  const submit = () => {
    const result = validateLicenseDraft(draft, data, workspace.id)
    setValidation(result)
    if (hasValidationErrors(result)) return
    if (Object.keys(result.warnings).length && JSON.stringify(validation?.warnings ?? {}) !== JSON.stringify(result.warnings)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as License)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create license' : `Edit ${item?.name ?? 'license'}`} description={`License metadata for ${workspace.name}. Do not store license keys; use location references only.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectInput label="Vendor" value={draft.vendorId ?? ''} onChange={(vendorId) => setDraft({ ...draft, vendorId })} options={[['', 'No vendor linked'], ...scoped.vendors.map((vendor) => [vendor.id, vendor.name] as [string, string])]} />
        <SelectInput label="License type" value={draft.licenseType} onChange={(licenseType) => setDraft({ ...draft, licenseType: licenseType as License['licenseType'] })} options={licenseTypeOptions.map((type) => [type, licenseTypeLabel(type)])} />
        <TextInput label="Product name" value={draft.productName} error={validation?.errors.productName} onChange={(productName) => setDraft({ ...draft, productName })} />
        <TextInput label="Seat count" type="number" value={String(draft.seatCount ?? 0)} onChange={(seatCount) => setDraft({ ...draft, seatCount: Number(seatCount) })} />
        <TextInput label="Renewal date" type="date" value={draft.renewalDate} error={validation?.errors.renewalDate} onChange={(renewalDate) => setDraft({ ...draft, renewalDate })} />
        <TextInput label="Expiry date" type="date" value={draft.expiryDate} error={validation?.errors.expiryDate} onChange={(expiryDate) => setDraft({ ...draft, expiryDate })} />
        <TextInput label="Portal URL" value={draft.portalUrl} error={validation?.errors.portalUrl} onChange={(portalUrl) => setDraft({ ...draft, portalUrl })} />
        <TextInput label="License location reference" value={draft.licenseLocation} error={validation?.errors.licenseLocation} onChange={(licenseLocation) => setDraft({ ...draft, licenseLocation })} />
        <TextInput label="Cost estimate" type="number" value={draft.costEstimate === undefined ? '' : String(draft.costEstimate)} error={validation?.errors.costEstimate} onChange={(costEstimate) => setDraft({ ...draft, costEstimate: costEstimate === '' ? undefined : Number(costEstimate) })} />
        <TextInput label="Currency" value={draft.currency ?? ''} error={validation?.errors.currency} onChange={(currency) => setDraft({ ...draft, currency })} />
        <TextInput label="Billing cycle" value={draft.billingCycle ?? ''} error={validation?.errors.billingCycle} onChange={(billingCycle) => setDraft({ ...draft, billingCycle })} />
        <TextInput label="Cost center" value={draft.costCenter ?? ''} error={validation?.errors.costCenter} onChange={(costCenter) => setDraft({ ...draft, costCenter })} />
        <TextInput label="Budget owner" value={draft.budgetOwner ?? ''} error={validation?.errors.budgetOwner} onChange={(budgetOwner) => setDraft({ ...draft, budgetOwner })} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <RelationSelector label="Assigned users" selectedIds={draft.assignedUserIds} options={scoped.users.map((user) => ({ id: user.id, label: user.displayName, meta: user.department }))} emptyText="No users assigned yet. Link users for seat reconciliation." onChange={(assignedUserIds) => setDraft({ ...draft, assignedUserIds })} />
        <RelationSelector label="Linked assets" selectedIds={draft.linkedAssetIds} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link devices covered by this license." onChange={(linkedAssetIds) => setDraft({ ...draft, linkedAssetIds })} />
        <RelationSelector label="Linked services" selectedIds={draft.linkedServiceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link the service this license supports." onChange={(linkedServiceIds) => setDraft({ ...draft, linkedServiceIds })} />
      </div>
      <TextAreaInput label="Cost notes" value={draft.costNotes} error={validation?.errors.costNotes} onChange={(costNotes) => setDraft({ ...draft, costNotes })} />
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
