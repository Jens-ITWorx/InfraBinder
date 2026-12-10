import { useState } from 'react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { Rack, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { hasValidationErrors, type FormValidationResult } from '../../lib/forms'
import { validateRackDraft } from '../../lib/networkValidation'
import { getSiteName } from '../../lib/workspaceSelectors'
import { FormShell } from './EditorFormShell'

export function RackForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Rack; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (rack: Rack) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Rack>(() => item ?? {
    id: `rack-${workspace.id}-${Date.now()}`,
    workspaceId: workspace.id,
    siteId: scoped.sites[0]?.id ?? '',
    locationId: scoped.locations[0]?.id ?? '',
    name: '',
    heightU: 42,
    notes: '',
    tagIds: [],
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Rack>>>()
  const submit = () => {
    const result = validateRackDraft(draft, data, workspace.id) as FormValidationResult<Partial<Rack>>
    setValidation(result)
    if (hasValidationErrors(result)) return
    if (Object.keys(result.warnings).length && JSON.stringify(validation?.warnings ?? {}) !== JSON.stringify(result.warnings)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Rack)
  }

  return (
    <FormShell title={mode === 'create' ? 'Create rack' : `Edit ${item?.name ?? 'rack'}`} description={`Physical rack documentation for ${workspace.name}. Rack photos can be attached as local evidence after saving.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <TextInput label="Height (U)" type="number" value={String(draft.heightU)} error={validation?.errors.heightU} onChange={(heightU) => setDraft({ ...draft, heightU: Number(heightU) })} />
        <SelectInput label="Site" value={draft.siteId} error={validation?.errors.siteId} onChange={(siteId) => setDraft({ ...draft, siteId })} options={[['', 'No site linked'], ...scoped.sites.map((site) => [site.id, site.name] as [string, string])]} />
        <SelectInput label="Location" value={draft.locationId} error={validation?.errors.locationId} onChange={(locationId) => setDraft({ ...draft, locationId })} options={[['', 'No location linked'], ...scoped.locations.map((location) => [location.id, `${location.name} (${getSiteName(data, location.siteId)})`] as [string, string])]} />
      </div>
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
