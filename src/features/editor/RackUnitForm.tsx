import { useState } from 'react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { RackUnit, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { mayStore, type FormValidationResult } from '../../lib/forms'
import { validateRackUnitDraft } from '../../lib/networkValidation'
import { newRecordId } from '../../lib/recordIds'
import { FormShell } from './EditorFormShell'
import { onlyId } from './formDefaults'

export function RackUnitForm({ mode, item, rackId, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: RackUnit; rackId?: string; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (unit: RackUnit) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<RackUnit>(() => item ?? {
    id: newRecordId('rackunit', workspace.id),
    workspaceId: workspace.id,
    rackId: rackId ?? onlyId(scoped.racks),
    unit: 1,
    linkedAssetId: '',
    label: '',
    notes: '',
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<RackUnit>>>()
  const submit = () => {
    const result = validateRackUnitDraft(draft, data, workspace.id) as FormValidationResult<Partial<RackUnit>>
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as RackUnit)
  }

  return (
    <FormShell title={mode === 'create' ? 'Create rack unit' : `Edit ${item?.label || `U${item?.unit ?? ''}`}`} description={`Rack position for ${workspace.name}. Link only assets from this workspace.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <SelectInput label="Rack" value={draft.rackId} error={validation?.errors.rackId} onChange={(rackId) => setDraft({ ...draft, rackId })} options={[['', 'Choose a rack'], ...scoped.racks.map((rack) => [rack.id, `${rack.name} (${rack.heightU}U)`] as [string, string])]} />
        <TextInput label="Unit" type="number" value={String(draft.unit)} error={validation?.errors.unit} warning={validation?.warnings.unit} onChange={(unit) => setDraft({ ...draft, unit: Number(unit) })} />
        <SelectInput label="Linked asset" value={draft.linkedAssetId ?? ''} error={validation?.errors.linkedAssetId} onChange={(linkedAssetId) => setDraft({ ...draft, linkedAssetId })} options={[['', 'No asset linked'], ...scoped.assets.map((asset) => [asset.id, `${asset.name} (${asset.assetType})`] as [string, string])]} />
        <TextInput label="Label" value={draft.label} error={validation?.errors.label} onChange={(label) => setDraft({ ...draft, label })} />
      </div>
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
