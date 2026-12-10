import { useState } from 'react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { IpAddressRecord, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { hasValidationErrors, type FormValidationResult } from '../../lib/forms'
import { validateIpAddressRecordDraft } from '../../lib/networkValidation'
import { networkTypeLabel } from '../../lib/networkUtils'
import { FormShell } from './EditorFormShell'

export function IpAddressRecordForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: IpAddressRecord; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (record: IpAddressRecord) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<IpAddressRecord>(() => item ? {
    ...item,
    linkedServiceIds: item.linkedServiceIds ?? [],
  } : {
    id: `ip-${workspace.id}-${Date.now()}`,
    workspaceId: workspace.id,
    ipAddress: '',
    status: 'unknown',
    subnetId: '',
    linkedAssetId: '',
    linkedNetworkObjectId: '',
    linkedServiceIds: [],
    notes: '',
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<IpAddressRecord>>>()
  const submit = () => {
    const result = validateIpAddressRecordDraft(draft, data, workspace.id) as FormValidationResult<Partial<IpAddressRecord>>
    setValidation(result)
    if (hasValidationErrors(result)) return
    if (Object.keys(result.warnings).length && JSON.stringify(validation?.warnings ?? {}) !== JSON.stringify(result.warnings)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as IpAddressRecord)
  }
  const subnetOptions = scoped.networkObjects
    .filter((networkObject) => networkObject.networkType === 'subnet')
    .map((networkObject) => [networkObject.id, `${networkObject.name}${networkObject.cidr ? ` (${networkObject.cidr})` : ''}`] as [string, string])
  const networkObjectOptions = scoped.networkObjects
    .map((networkObject) => [networkObject.id, `${networkObject.name} (${networkTypeLabel(networkObject.networkType)})`] as [string, string])

  return (
    <FormShell title={mode === 'create' ? 'Create IP address record' : `Edit ${item?.ipAddress ?? 'IP address record'}`} description={`IP registry for ${workspace.name}. Duplicate checks and relations stay scoped to this workspace.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="IP address" value={draft.ipAddress} error={validation?.errors.ipAddress} warning={validation?.warnings.ipAddress} onChange={(ipAddress) => setDraft({ ...draft, ipAddress })} />
        <SelectInput label="Status" value={draft.status} onChange={(status) => setDraft({ ...draft, status: status as IpAddressRecord['status'] })} options={[['used', 'Used'], ['reserved', 'Reserved'], ['available', 'Available'], ['unknown', 'Unknown'], ['conflict', 'Conflict']]} />
        <SelectInput label="Subnet" value={draft.subnetId ?? ''} error={validation?.errors.subnetId} onChange={(subnetId) => setDraft({ ...draft, subnetId })} options={[['', 'No subnet linked'], ...subnetOptions]} />
        <SelectInput label="Linked asset" value={draft.linkedAssetId ?? ''} error={validation?.errors.linkedAssetId} onChange={(linkedAssetId) => setDraft({ ...draft, linkedAssetId })} options={[['', 'No asset linked'], ...scoped.assets.map((asset) => [asset.id, `${asset.name} (${asset.assetType})`] as [string, string])]} />
        <SelectInput label="Linked network object" value={draft.linkedNetworkObjectId ?? ''} error={validation?.errors.linkedNetworkObjectId} onChange={(linkedNetworkObjectId) => setDraft({ ...draft, linkedNetworkObjectId })} options={[['', 'No network object linked'], ...networkObjectOptions]} />
      </div>
      <RelationSelector label="Linked services" selectedIds={draft.linkedServiceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link a service when this IP supports a business function." onChange={(linkedServiceIds) => setDraft({ ...draft, linkedServiceIds })} />
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
