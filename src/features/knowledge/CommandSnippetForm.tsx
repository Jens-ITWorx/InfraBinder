import { Plus } from 'lucide-react'
import type { CommandSnippet, CommandSnippetPlatform, CommandSnippetRiskLevel } from '../../types'
import { commandSnippetPlatforms, commandSnippetRiskLevels } from '../../lib/commandSnippets'

type RelationItem = { id: string; label: string }

export function CommandSnippetForm({
  draft,
  editingId,
  formStatus,
  procedureItems,
  serviceItems,
  onDraftChange,
  onRelationChange,
  onSave,
  onCancelEdit,
}: {
  draft: Partial<CommandSnippet>
  editingId: string
  formStatus: string
  procedureItems: RelationItem[]
  serviceItems: RelationItem[]
  onDraftChange: (draft: Partial<CommandSnippet>) => void
  onRelationChange: (field: 'relatedProcedureIds' | 'relatedServiceIds', id: string, checked: boolean) => void
  onSave: () => void
  onCancelEdit: () => void
}) {
  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="text-sm font-semibold text-slate-900">{editingId ? 'Edit command snippet' : 'Add command snippet'}</h3>
      <label className="block text-sm font-medium text-slate-700">
        Title
        <input aria-label="Command snippet title" className="input mt-1" value={draft.title ?? ''} onChange={(event) => onDraftChange({ ...draft, title: event.target.value })} placeholder="Restart print spooler" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Platform
          <select aria-label="Command snippet platform" className="input mt-1" value={draft.platform ?? 'other'} onChange={(event) => onDraftChange({ ...draft, platform: event.target.value as CommandSnippetPlatform })}>
            {commandSnippetPlatforms.map((platform) => <option key={platform} value={platform}>{platform}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Risk
          <select aria-label="Command snippet risk" className="input mt-1" value={draft.riskLevel ?? 'medium'} onChange={(event) => onDraftChange({ ...draft, riskLevel: event.target.value as CommandSnippetRiskLevel })}>
            {commandSnippetRiskLevels.map((risk) => <option key={risk} value={risk}>{risk}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium text-slate-700">
        Description
        <textarea aria-label="Command snippet description" className="input mt-1 min-h-20" value={draft.description ?? ''} onChange={(event) => onDraftChange({ ...draft, description: event.target.value })} placeholder="When support should copy this command and what it checks." />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Command
        <textarea aria-label="Command snippet command" className="input mt-1 min-h-28 font-mono text-xs" value={draft.command ?? ''} onChange={(event) => onDraftChange({ ...draft, command: event.target.value })} placeholder="Get-Service Spooler" />
      </label>
      <RelationCheckboxes
        title="Related procedures"
        values={draft.relatedProcedureIds ?? []}
        items={procedureItems}
        onChange={(id, checked) => onRelationChange('relatedProcedureIds', id, checked)}
      />
      <RelationCheckboxes
        title="Related services"
        values={draft.relatedServiceIds ?? []}
        items={serviceItems}
        onChange={(id, checked) => onRelationChange('relatedServiceIds', id, checked)}
      />
      {formStatus && <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">{formStatus}</div>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" onClick={onSave}>
          <Plus size={15} /> {editingId ? 'Save snippet' : 'Add snippet'}
        </button>
        {editingId && (
          <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onCancelEdit}>
            Cancel edit
          </button>
        )}
      </div>
    </div>
  )
}

function RelationCheckboxes({
  title,
  values,
  items,
  onChange,
}: {
  title: string
  values: string[]
  items: RelationItem[]
  onChange: (id: string, checked: boolean) => void
}) {
  return (
    <fieldset className="rounded-lg border border-slate-200 bg-white p-3">
      <legend className="px-1 text-xs font-semibold uppercase text-slate-500">{title}</legend>
      <div className="mt-2 grid max-h-36 gap-2 overflow-auto sm:grid-cols-2">
        {items.map((item) => (
          <label key={item.id} className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={values.includes(item.id)} onChange={(event) => onChange(item.id, event.target.checked)} />
            <span className="min-w-0 truncate">{item.label}</span>
          </label>
        ))}
        {!items.length && <div className="text-sm text-slate-500">No scoped records available.</div>}
      </div>
    </fieldset>
  )
}
