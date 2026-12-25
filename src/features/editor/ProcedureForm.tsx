import { useState } from 'react'
import { ListEditor, RelationSelector, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { mayStore, validateProcedureDraft, type FormValidationResult } from '../../lib/forms'
import { normalizeProcedureSteps, syncPlainProcedureSteps } from '../../lib/procedures'
import type { Procedure, Workspace } from '../../types'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import { FormShell } from './EditorFormShell'
import { newRecordId } from '../../lib/recordIds'
import { ProcedureStepEditor } from './ProcedureStepEditor'

export function ProcedureForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Procedure; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (procedure: Procedure) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Procedure>(() => item ?? {
    id: newRecordId('proc', workspace.id),
    workspaceId: workspace.id,
    title: '',
    category: 'Support',
    purpose: '',
    whenToUse: '',
    requirements: [],
    steps: [],
    structuredSteps: [],
    verification: '',
    escalation: '',
    relatedAssetIds: [],
    relatedServiceIds: [],
    qualityScore: 0,
    missingFields: [],
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Procedure>>>()
  const submit = () => {
    const result = validateProcedureDraft(draft, data, workspace.id)
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave(syncPlainProcedureSteps({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Procedure))
  }
  const structuredSteps = draft.structuredSteps && (draft.structuredSteps.length > 0 || draft.steps.length === 0)
    ? draft.structuredSteps
    : normalizeProcedureSteps(draft)
  return (
    <FormShell title={mode === 'create' ? 'Create procedure' : `Edit ${item?.title ?? 'procedure'}`} description={`Procedure content for ${workspace.name}.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Title" value={draft.title} error={validation?.errors.title} warning={validation?.warnings.title} onChange={(title) => setDraft({ ...draft, title })} />
        <TextInput label="Category" value={draft.category} error={validation?.errors.category} onChange={(category) => setDraft({ ...draft, category })} />
      </div>
      <TextAreaInput label="Purpose" value={draft.purpose} error={validation?.errors.purpose} onChange={(purpose) => setDraft({ ...draft, purpose })} />
      <TextAreaInput label="When to use" value={draft.whenToUse} error={validation?.errors.whenToUse} onChange={(whenToUse) => setDraft({ ...draft, whenToUse })} />
      <ListEditor label="Requirements" items={draft.requirements} error={validation?.errors.requirements} onChange={(requirements) => setDraft({ ...draft, requirements })} placeholder="Add requirement" />
      <ProcedureStepEditor steps={structuredSteps} error={validation?.errors.structuredSteps ?? validation?.errors.steps} onChange={(structuredSteps) => setDraft({ ...draft, structuredSteps, steps: structuredSteps.map((step) => step.text) })} />
      <TextAreaInput label="Verification" value={draft.verification} error={validation?.errors.verification} onChange={(verification) => setDraft({ ...draft, verification })} />
      <TextAreaInput label="Escalation" value={draft.escalation} error={validation?.errors.escalation} onChange={(escalation) => setDraft({ ...draft, escalation })} />
      <div className="grid gap-4 xl:grid-cols-2">
        <RelationSelector label="Related assets" selectedIds={draft.relatedAssetIds} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link affected infrastructure objects." onChange={(relatedAssetIds) => setDraft({ ...draft, relatedAssetIds })} />
        <RelationSelector label="Related services" selectedIds={draft.relatedServiceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link the service this procedure supports." onChange={(relatedServiceIds) => setDraft({ ...draft, relatedServiceIds })} />
      </div>
    </FormShell>
  )
}
