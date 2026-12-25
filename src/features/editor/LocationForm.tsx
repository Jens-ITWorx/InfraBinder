import { useState } from 'react'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { mayStore, validateLocationDraft, type FormValidationResult } from '../../lib/forms'
import type { Location, Workspace } from '../../types'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import { newRecordId } from '../../lib/recordIds'
import { FormShell } from './EditorFormShell'
import { onlyId } from './formDefaults'

export function LocationForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Location; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (location: Location) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Location>(() => item ? {
    ...item,
    floor: item.floor ?? '',
    room: item.room ?? '',
    assetIds: item.assetIds ?? [],
    serviceIds: item.serviceIds ?? [],
    knownIssueIds: item.knownIssueIds ?? [],
    procedureIds: item.procedureIds ?? [],
    qualityScore: item.qualityScore ?? 0,
    missingFields: item.missingFields ?? [],
  } : {
    id: newRecordId('loc', workspace.id),
    workspaceId: workspace.id,
    siteId: onlyId(scoped.sites),
    name: '',
    type: 'Office Room',
    floor: '',
    room: '',
    notes: '',
    assetIds: [],
    serviceIds: [],
    knownIssueIds: [],
    procedureIds: [],
    qualityScore: 0,
    missingFields: [],
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Location>>>()
  const submit = () => {
    const result = validateLocationDraft(draft, data, workspace.id)
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Location)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create location' : `Edit ${item?.name ?? 'location'}`} description={`Physical or logical location inside ${workspace.name}.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectInput label="Site" value={draft.siteId} error={validation?.errors.siteId} onChange={(siteId) => setDraft({ ...draft, siteId })} options={[...(scoped.sites.some((site) => site.id === draft.siteId) ? [] : [['', 'Choose a site'] as [string, string]]), ...scoped.sites.map((site) => [site.id, site.name] as [string, string])]} />
        <TextInput label="Type" value={draft.type} error={validation?.errors.type} onChange={(type) => setDraft({ ...draft, type })} />
        <TextInput label="Floor" value={draft.floor ?? ''} error={validation?.errors.floor} onChange={(floor) => setDraft({ ...draft, floor })} />
        <TextInput label="Room" value={draft.room ?? ''} error={validation?.errors.room} onChange={(room) => setDraft({ ...draft, room })} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <RelationSelector label="Linked assets" selectedIds={draft.assetIds ?? []} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link assets installed or used here." onChange={(assetIds) => setDraft({ ...draft, assetIds })} />
        <RelationSelector label="Linked services" selectedIds={draft.serviceIds ?? []} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link services supported from this location." onChange={(serviceIds) => setDraft({ ...draft, serviceIds })} />
        <RelationSelector label="Linked known issues" selectedIds={draft.knownIssueIds ?? []} options={scoped.knownIssues.map((issue) => ({ id: issue.id, label: issue.title, meta: issue.status.replaceAll('_', ' ') }))} emptyText="No known issues linked yet. Link recurring location problems." onChange={(knownIssueIds) => setDraft({ ...draft, knownIssueIds })} />
        <RelationSelector label="Linked procedures" selectedIds={draft.procedureIds ?? []} options={scoped.procedures.map((procedure) => ({ id: procedure.id, label: procedure.title, meta: procedure.category }))} emptyText="No procedures linked yet. Link visit, rack or troubleshooting steps." onChange={(procedureIds) => setDraft({ ...draft, procedureIds })} />
      </div>
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
