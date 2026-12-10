import { useState } from 'react'
import { RelationSelector, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { Badge } from '../../components/panels/StatusBadge'
import { hasValidationErrors, validateSiteDraft, type FormValidationResult } from '../../lib/forms'
import type { Site, Workspace } from '../../types'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import { FormShell } from './EditorFormShell'

export function SiteForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: Site; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (site: Site) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<Site>(() => item ? {
    ...item,
    primaryContact: item.primaryContact ?? '',
    assetIds: item.assetIds ?? [],
    serviceIds: item.serviceIds ?? [],
    qualityScore: item.qualityScore ?? 0,
    missingFields: item.missingFields ?? [],
  } : {
    id: `site-${workspace.id}-${Date.now()}`,
    workspaceId: workspace.id,
    name: '',
    type: 'Office',
    address: '',
    primaryContact: '',
    notes: '',
    assetIds: [],
    serviceIds: [],
    qualityScore: 0,
    missingFields: [],
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<Site>>>()
  const submit = () => {
    const result = validateSiteDraft(draft, data, workspace.id)
    setValidation(result)
    if (hasValidationErrors(result)) return
    if (Object.keys(result.warnings).length && JSON.stringify(validation?.warnings ?? {}) !== JSON.stringify(result.warnings)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as Site)
  }
  return (
    <FormShell title={mode === 'create' ? 'Create site' : `Edit ${item?.name ?? 'site'}`} description={`Site documentation for ${workspace.name}. Relations stay inside this workspace.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <TextInput label="Type" value={draft.type} error={validation?.errors.type} onChange={(type) => setDraft({ ...draft, type })} />
        <TextInput label="Address" value={draft.address} error={validation?.errors.address} onChange={(address) => setDraft({ ...draft, address })} />
        <TextInput label="Primary contact" value={draft.primaryContact ?? ''} error={validation?.errors.primaryContact} onChange={(primaryContact) => setDraft({ ...draft, primaryContact })} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Linked locations</div>
          <div className="flex flex-wrap gap-1.5">
            {scoped.locations.filter((location) => location.siteId === draft.id).length
              ? scoped.locations.filter((location) => location.siteId === draft.id).map((location) => <Badge key={location.id} tone="blue">{location.name}</Badge>)
              : <span className="text-xs leading-5 text-slate-500">No locations linked yet. Save the site, then create locations inside it.</span>}
          </div>
        </div>
        <RelationSelector label="Linked assets" selectedIds={draft.assetIds ?? []} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link assets for site handovers." onChange={(assetIds) => setDraft({ ...draft, assetIds })} />
        <RelationSelector label="Linked services" selectedIds={draft.serviceIds ?? []} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link services that belong to this site." onChange={(serviceIds) => setDraft({ ...draft, serviceIds })} />
      </div>
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
