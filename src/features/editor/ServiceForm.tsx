import { useState } from 'react'
import { ListEditor, RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { mayStore, validateServiceDraft, type FormValidationResult } from '../../lib/forms'
import type { Service, Workspace } from '../../types'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import { newRecordId } from '../../lib/recordIds'
import { FormShell } from './EditorFormShell'

export function ServiceForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Service; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (service: Service) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Service>(() => item ?? {
    id: newRecordId('srv', workspace.id),
    workspaceId: workspace.id,
    name: '',
    purpose: '',
    criticality: 'medium',
    owner: '',
    dependencies: [],
    assetIds: [],
    procedureIds: [],
    knownIssueIds: [],
    escalation: '',
    escalationOwner: '',
    escalationEmail: '',
    escalationPhone: '',
    escalationHours: '',
    notes: '',
    qualityScore: 0,
    missingFields: [],
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Service>>>()
  const submit = () => {
    const result = validateServiceDraft(draft, data, workspace.id)
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Service)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create service' : `Edit ${item?.name ?? 'service'}`} description={`Service documentation for ${workspace.name}.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectInput label="Criticality" value={draft.criticality} onChange={(criticality) => setDraft({ ...draft, criticality: criticality as Service['criticality'] })} options={[['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['critical', 'Critical']]} />
        <TextInput label="Owner" value={draft.owner} error={validation?.errors.owner} onChange={(owner) => setDraft({ ...draft, owner })} />
      </div>
      <TextAreaInput label="Purpose" value={draft.purpose} error={validation?.errors.purpose} onChange={(purpose) => setDraft({ ...draft, purpose })} />
      <ListEditor label="Dependencies" items={draft.dependencies} onChange={(dependencies) => setDraft({ ...draft, dependencies })} placeholder="Add dependency" />
      <div className="grid gap-4 xl:grid-cols-3">
        <RelationSelector label="Linked assets" selectedIds={draft.assetIds} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link assets that deliver this service." onChange={(assetIds) => setDraft({ ...draft, assetIds })} />
        <RelationSelector label="Linked procedures" selectedIds={draft.procedureIds} options={scoped.procedures.map((procedure) => ({ id: procedure.id, label: procedure.title, meta: procedure.category }))} emptyText="No procedures linked yet. Link procedures for repeatable support." onChange={(procedureIds) => setDraft({ ...draft, procedureIds })} />
        <RelationSelector label="Linked known issues" selectedIds={draft.knownIssueIds} options={scoped.knownIssues.map((issue) => ({ id: issue.id, label: issue.title, meta: issue.status.replaceAll('_', ' ') }))} emptyText="No known issues linked yet. Link recurring service problems." onChange={(knownIssueIds) => setDraft({ ...draft, knownIssueIds })} />
      </div>
      <TextAreaInput label="Escalation" value={draft.escalation ?? ''} error={validation?.errors.escalation} onChange={(escalation) => setDraft({ ...draft, escalation })} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Escalation owner" value={draft.escalationOwner ?? ''} error={validation?.errors.escalationOwner} onChange={(escalationOwner) => setDraft({ ...draft, escalationOwner })} />
        <TextInput label="Escalation email" value={draft.escalationEmail ?? ''} error={validation?.errors.escalationEmail} onChange={(escalationEmail) => setDraft({ ...draft, escalationEmail })} />
        <TextInput label="Escalation phone" value={draft.escalationPhone ?? ''} error={validation?.errors.escalationPhone} onChange={(escalationPhone) => setDraft({ ...draft, escalationPhone })} />
        <TextInput label="Escalation hours" value={draft.escalationHours ?? ''} error={validation?.errors.escalationHours} onChange={(escalationHours) => setDraft({ ...draft, escalationHours })} />
      </div>
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
