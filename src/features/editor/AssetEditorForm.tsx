import { useState } from 'react'
import {
  RelationSelector,
  SelectInput,
  TextAreaInput,
  TextInput,
} from '../../components/forms/FormControls'
import {
  mayStore,
  validateAssetDraft,
  type FormValidationResult,
} from '../../lib/forms'
import { getSiteName } from '../../lib/workspaceSelectors'
import type { Asset, Workspace } from '../../types'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import { newRecordId } from '../../lib/recordIds'
import { FormShell } from './EditorFormShell'
import { onlyId } from './formDefaults'

export function AssetForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Asset; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (asset: Asset) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Asset>(() => item ?? {
    id: newRecordId('ast', workspace.id),
    workspaceId: workspace.id,
    siteId: onlyId(scoped.sites),
    locationId: '',
    name: '',
    assetType: 'Workstation',
    brand: '',
    model: '',
    serialNumber: '',
    assetTag: '',
    status: 'in_use',
    assignedUserId: '',
    ipAddress: '',
    macAddress: '',
    serviceIds: [],
    procedureIds: [],
    knownIssueIds: [],
    notes: '',
    qualityScore: 0,
    missingFields: [],
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Asset>>>()
  const siteOf = (locationId: string) => scoped.locations.find((location) => location.id === locationId)?.siteId ?? ''
  const locationFits = (locationId: string, siteId: string) => !siteId || !siteOf(locationId) || siteOf(locationId) === siteId
  const submit = () => {
    const result = validateAssetDraft(draft, data, workspace.id)
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Asset)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create asset' : `Edit ${item?.name ?? 'asset'}`} description={`Scope: ${workspace.name} only. Relations can only point to this workspace.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} onChange={(name) => setDraft({ ...draft, name })} />
        <TextInput label="Asset type" value={draft.assetType} error={validation?.errors.assetType} onChange={(assetType) => setDraft({ ...draft, assetType })} />
        <TextInput label="Brand" value={draft.brand} error={validation?.errors.brand} onChange={(brand) => setDraft({ ...draft, brand })} />
        <TextInput label="Model" value={draft.model} error={validation?.errors.model} onChange={(model) => setDraft({ ...draft, model })} />
        <TextInput label="Serial number" value={draft.serialNumber} warning={validation?.warnings.serialNumber} onChange={(serialNumber) => setDraft({ ...draft, serialNumber })} />
        <TextInput label="Asset tag" value={draft.assetTag} warning={validation?.warnings.assetTag} onChange={(assetTag) => setDraft({ ...draft, assetTag })} />
        <SelectInput label="Status" value={draft.status} onChange={(status) => setDraft({ ...draft, status: status as Asset['status'] })} options={[['in_use', 'In use'], ['stock', 'Stock'], ['maintenance', 'Maintenance'], ['decommissioned', 'Decommissioned']]} />
        <SelectInput label="Site" value={draft.siteId} onChange={(siteId) => setDraft({ ...draft, siteId, locationId: locationFits(draft.locationId, siteId) ? draft.locationId : '' })} options={[['', 'Not assigned'], ...scoped.sites.map((site) => [site.id, site.name] as [string, string])]} />
        <SelectInput label="Location" value={draft.locationId} onChange={(locationId) => setDraft({ ...draft, locationId, siteId: siteOf(locationId) || draft.siteId })} options={[['', 'Not assigned'], ...scoped.locations.filter((location) => !draft.siteId || !location.siteId || location.siteId === draft.siteId || location.id === draft.locationId).map((location) => [location.id, `${location.name} (${getSiteName(data, location.siteId)})`] as [string, string])]} />
        <SelectInput label="Assigned user" value={draft.assignedUserId ?? ''} onChange={(assignedUserId) => setDraft({ ...draft, assignedUserId })} options={[['', 'Not assigned'], ...scoped.users.map((user) => [user.id, user.displayName] as [string, string])]} />
        <TextInput label="IP address" value={draft.ipAddress} error={validation?.errors.ipAddress} onChange={(ipAddress) => setDraft({ ...draft, ipAddress })} />
        <TextInput label="MAC address" value={draft.macAddress} onChange={(macAddress) => setDraft({ ...draft, macAddress })} />
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-slate-800">
        <input type="checkbox" checked={draft.rackMounted ?? false} onChange={(event) => setDraft({ ...draft, rackMounted: event.target.checked })} /> Mounted in a rack
      </label>
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
      <div className="grid gap-4 xl:grid-cols-3">
        <RelationSelector label="Linked services" selectedIds={draft.serviceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link a service so support knows what this asset supports." onChange={(serviceIds) => setDraft({ ...draft, serviceIds })} />
        <RelationSelector label="Linked procedures" selectedIds={draft.procedureIds} options={scoped.procedures.map((procedure) => ({ id: procedure.id, label: procedure.title, meta: procedure.category }))} emptyText="No procedures linked yet. Link a procedure so support knows what to follow." onChange={(procedureIds) => setDraft({ ...draft, procedureIds })} />
        <RelationSelector label="Linked known issues" selectedIds={draft.knownIssueIds} options={scoped.knownIssues.map((issue) => ({ id: issue.id, label: issue.title, meta: issue.status.replaceAll('_', ' ') }))} emptyText="No known issues linked yet. Link recurring issues so support does not start from zero." onChange={(knownIssueIds) => setDraft({ ...draft, knownIssueIds })} />
      </div>
    </FormShell>
  )
}
