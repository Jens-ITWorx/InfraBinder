import { useState } from 'react'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { mayStore, validateKnownIssueDraft, type FormValidationResult } from '../../lib/forms'
import { networkTypeLabel } from '../../lib/networkUtils'
import type { KnownIssue, Workspace } from '../../types'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import { newRecordId } from '../../lib/recordIds'
import { FormShell } from './EditorFormShell'
import { TagField } from './TagField'

export function KnownIssueForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: KnownIssue; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (issue: KnownIssue) => void }) {
  const now = new Date().toISOString()
  const linkedOptions = [
    ...scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: `Asset - ${asset.assetType}` })),
    ...scoped.services.map((service) => ({ id: service.id, label: service.name, meta: `Service - ${service.criticality}` })),
    ...scoped.procedures.map((procedure) => ({ id: procedure.id, label: procedure.title, meta: `Procedure - ${procedure.category}` })),
    ...scoped.locations.map((location) => ({ id: location.id, label: location.name, meta: `Location - ${location.type}` })),
  ]
  linkedOptions.push(...scoped.networkObjects.map((networkObject) => ({ id: networkObject.id, label: networkObject.name, meta: `Network - ${networkTypeLabel(networkObject.networkType)}` })))
  const [draft, setDraft] = useState<KnownIssue>(() => item ?? {
    id: newRecordId('ki', workspace.id),
    workspaceId: workspace.id,
    title: '',
    linkedObjectIds: [],
    symptoms: '',
    impact: '',
    workaround: '',
    permanentFix: '',
    status: 'investigating',
    procedureIds: [],
    lastObserved: now,
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<KnownIssue>>>()
  const submit = () => {
    const result = validateKnownIssueDraft(draft, data, workspace.id)
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as KnownIssue)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create known issue' : `Edit ${item?.title ?? 'known issue'}`} description={`Known troubleshooting context for ${workspace.name}.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Title" value={draft.title} error={validation?.errors.title} onChange={(title) => setDraft({ ...draft, title })} />
        <SelectInput label="Status" value={draft.status} onChange={(status) => setDraft({ ...draft, status: status as KnownIssue['status'] })} options={[['investigating', 'Investigating'], ['workaround_available', 'Workaround available'], ['resolved', 'Resolved'], ['monitoring', 'Monitoring']]} />
        <TextInput label="Last observed" type="date" value={draft.lastObserved.slice(0, 10)} onChange={(lastObserved) => setDraft({ ...draft, lastObserved: lastObserved ? `${lastObserved}T00:00:00.000Z` : '' })} />
      </div>
      <RelationSelector label="Linked objects" selectedIds={draft.linkedObjectIds} options={linkedOptions} emptyText="No objects linked yet. Link the affected asset, service, procedure, location or network object." onChange={(linkedObjectIds) => setDraft({ ...draft, linkedObjectIds })} />
      <RelationSelector label="Related procedures" selectedIds={draft.procedureIds} options={scoped.procedures.map((procedure) => ({ id: procedure.id, label: procedure.title, meta: procedure.category }))} emptyText="No procedures linked yet. Link the fix or diagnostic steps." onChange={(procedureIds) => setDraft({ ...draft, procedureIds })} />
      <TagField tags={scoped.tags} value={draft.tagIds} onChange={(tagIds) => setDraft({ ...draft, tagIds })} />
      <TextAreaInput label="Symptoms" value={draft.symptoms} error={validation?.errors.symptoms} onChange={(symptoms) => setDraft({ ...draft, symptoms })} />
      <TextAreaInput label="Impact" value={draft.impact} error={validation?.errors.impact} onChange={(impact) => setDraft({ ...draft, impact })} />
      <TextAreaInput label="Workaround" value={draft.workaround} error={validation?.errors.workaround} onChange={(workaround) => setDraft({ ...draft, workaround })} />
      <TextAreaInput label="Permanent fix" value={draft.permanentFix} error={validation?.errors.permanentFix} onChange={(permanentFix) => setDraft({ ...draft, permanentFix })} />
    </FormShell>
  )
}
