import type { Tag, Workspace } from '../../types'
import { Badge } from '../../components/panels/StatusBadge'
import { APP_RELEASE_LABEL } from '../../lib/release'
import { SettingLine, SettingsSection } from './SettingsPrimitives'

function TagChipList({ tagIds = [], tags }: { tagIds?: string[]; tags: Tag[] }) {
  const selected = tagIds.map((id) => tags.find((tag) => tag.id === id)).filter(Boolean) as Tag[]
  if (!selected.length) {
    return <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">No tags assigned yet.</div>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {selected.map((tag) => <Badge key={tag.id} tone={tag.variant ?? 'slate'}>{tag.name}</Badge>)}
    </div>
  )
}

export function SettingsTemplatesTab({
  workspace,
  workspaceTags,
  workspaceSavedViews,
  builtInTemplateCount,
  customTemplateCount,
  newTagName,
  onNewTagNameChange,
  onCreateTag,
  onOpenTemplates,
  onExportTemplates,
  onResetTemplates,
}: {
  workspace: Workspace
  workspaceTags: Tag[]
  workspaceSavedViews: unknown[]
  builtInTemplateCount: number
  customTemplateCount: number
  newTagName: string
  onNewTagNameChange: (value: string) => void
  onCreateTag: () => void
  onOpenTemplates: () => void
  onExportTemplates: () => void
  onResetTemplates: () => void
}) {
  return (
    <>
      <SettingsSection title="Template Library" description="Manage global no-customer-data templates and workspace starters.">
        <div className="grid gap-2 text-sm text-slate-700">
          <SettingLine label="Built-in templates" value={`${builtInTemplateCount} active`} />
          <SettingLine label="Custom templates" value={`${customTemplateCount} active`} />
          <SettingLine label="Principle" value="Global template - No customer data" />
        </div>
        <div className="mt-3 grid gap-2">
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onOpenTemplates}>Open Template Library</button>
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onExportTemplates}>Export custom templates JSON</button>
          <button className="rounded-lg border border-amber-200 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50" onClick={onResetTemplates}>Reset built-in templates</button>
        </div>
      </SettingsSection>

      <SettingsSection title="Tags & Saved Views" description={`Workspace-scoped labels and reusable search filters for ${workspace.name}.`}>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <input className="input" value={newTagName} onChange={(event) => onNewTagNameChange(event.target.value)} placeholder="New tag name" aria-label="New tag name" />
          <button className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-40" disabled={!newTagName.trim()} onClick={onCreateTag}>Create tag</button>
        </div>
        <div className="mt-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Tags</div>
          <TagChipList tagIds={workspaceTags.map((tag) => tag.id)} tags={workspaceTags} />
        </div>
        <div className="mt-4 grid gap-2 text-sm text-slate-700">
          <SettingLine label="Saved views" value={`${workspaceSavedViews.length} active`} />
          <SettingLine label="Tag scope" value={`${workspace.name} only`} />
        </div>
      </SettingsSection>

      <SettingsSection title="About" description="InfraBinder focuses on structured support knowledge, workspace isolation and local documentation output.">
        <div className="text-sm leading-6 text-slate-600">{APP_RELEASE_LABEL}. No backend, accounts, monitoring, ticketing or password-manager features are included in this local-first release.</div>
      </SettingsSection>
    </>
  )
}
