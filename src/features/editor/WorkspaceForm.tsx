import { useState } from 'react'
import { SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { mayStore, validateWorkspaceDraft, type FormValidationResult } from '../../lib/forms'
import type { Workspace } from '../../types'
import { newRecordId } from '../../lib/recordIds'
import { FormShell } from './EditorFormShell'

export function WorkspaceForm({ mode, item, onClose, onSave }: { mode: 'create' | 'edit'; item?: Workspace; onClose: () => void; onSave: (workspace: Workspace) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Workspace>(() => item ?? {
    id: newRecordId('ws', 'local'),
    name: '',
    type: 'customer',
    description: '',
    supportLevel: 'Local support',
    qualityScore: 0,
    attentionSummary: 'New workspace. Add objects to build support context.',
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Workspace>>>()
  const submit = () => {
    const result = validateWorkspaceDraft(draft)
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave({ ...draft, name: draft.name.trim(), updatedAt: new Date().toISOString() })
  }
  return (
    <FormShell title={mode === 'create' ? 'Create workspace' : 'Edit workspace'} description="A workspace is a separated customer, lab or internal documentation scope." validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectInput label="Type" value={draft.type} onChange={(type) => setDraft({ ...draft, type: type as Workspace['type'] })} options={[['customer', 'Customer'], ['internal', 'Internal'], ['lab', 'Lab'], ['demo', 'Reference']]} />
        <TextInput label="Support level" value={draft.supportLevel} error={validation?.errors.supportLevel} onChange={(supportLevel) => setDraft({ ...draft, supportLevel })} />
        <TextInput label="Attention summary" value={draft.attentionSummary} error={validation?.errors.attentionSummary} onChange={(attentionSummary) => setDraft({ ...draft, attentionSummary })} />
      </div>
      <TextAreaInput label="Description" value={draft.description} error={validation?.errors.description} onChange={(description) => setDraft({ ...draft, description })} />
    </FormShell>
  )
}
