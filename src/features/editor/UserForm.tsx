import { useState } from 'react'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { hasValidationErrors, validateUserDraft, type FormValidationResult } from '../../lib/forms'
import { getSiteName } from '../../lib/workspaceSelectors'
import type { User, Workspace } from '../../types'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import { FormShell } from './EditorFormShell'

export function UserForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: User; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (user: User) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<User>(() => item ?? {
    id: `usr-${workspace.id}-${Date.now()}`,
    workspaceId: workspace.id,
    displayName: '',
    username: '',
    department: '',
    role: '',
    email: '',
    siteId: scoped.sites[0]?.id ?? '',
    locationId: scoped.locations[0]?.id ?? '',
    assetIds: [],
    serviceIds: [],
    accessNotes: '',
    supportNotes: '',
    qualityScore: 70,
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<User>>>()
  const submit = () => {
    const result = validateUserDraft(draft, data, workspace.id)
    setValidation(result)
    if (hasValidationErrors(result)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as User)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create user' : `Edit ${item?.displayName ?? 'user'}`} description={`User support context for ${workspace.name}.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Display name" value={draft.displayName} error={validation?.errors.displayName} onChange={(displayName) => setDraft({ ...draft, displayName })} />
        <TextInput label="Username" value={draft.username} error={validation?.errors.username} warning={validation?.warnings.username} onChange={(username) => setDraft({ ...draft, username })} />
        <TextInput label="Department" value={draft.department} error={validation?.errors.department} onChange={(department) => setDraft({ ...draft, department })} />
        <TextInput label="Role" value={draft.role} error={validation?.errors.role} onChange={(role) => setDraft({ ...draft, role })} />
        <TextInput label="Email" value={draft.email} error={validation?.errors.email} warning={validation?.warnings.email} onChange={(email) => setDraft({ ...draft, email })} />
        <SelectInput label="Site" value={draft.siteId} onChange={(siteId) => setDraft({ ...draft, siteId })} options={scoped.sites.map((site) => [site.id, site.name])} />
        <SelectInput label="Location" value={draft.locationId} onChange={(locationId) => setDraft({ ...draft, locationId })} options={scoped.locations.map((location) => [location.id, `${location.name} (${getSiteName(data, location.siteId)})`])} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <RelationSelector label="Linked assets" selectedIds={draft.assetIds} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link devices this user depends on." onChange={(assetIds) => setDraft({ ...draft, assetIds })} />
        <RelationSelector label="Linked services" selectedIds={draft.serviceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link services that matter for support." onChange={(serviceIds) => setDraft({ ...draft, serviceIds })} />
      </div>
      <TextAreaInput label="Access notes" value={draft.accessNotes} error={validation?.errors.accessNotes} onChange={(accessNotes) => setDraft({ ...draft, accessNotes })} />
      <TextAreaInput label="Support notes" value={draft.supportNotes} error={validation?.errors.supportNotes} onChange={(supportNotes) => setDraft({ ...draft, supportNotes })} />
    </FormShell>
  )
}
