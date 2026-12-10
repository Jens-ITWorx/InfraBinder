import { useState } from 'react'
import type { CommandSnippet, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { CommandSnippetHandlers } from '../../types/viewContracts'
import { Badge } from '../../components/panels/StatusBadge'
import { CommandSnippetForm } from './CommandSnippetForm'
import { CommandSnippetList } from './CommandSnippetList'

export function CommandLibraryPanel({
  workspace,
  data,
  snippets,
  selectedProcedureId,
  handlers,
}: {
  workspace: Workspace
  data: LocalFirstData
  snippets: CommandSnippet[]
  selectedProcedureId?: string
  handlers: CommandSnippetHandlers
}) {
  const emptyDraft = (): Partial<CommandSnippet> => ({
    workspaceId: workspace.id,
    title: '',
    platform: 'powershell',
    command: '',
    description: '',
    riskLevel: 'medium',
    relatedProcedureIds: selectedProcedureId ? [selectedProcedureId] : [],
    relatedServiceIds: [],
    tagIds: [],
  })
  const [draft, setDraft] = useState<Partial<CommandSnippet>>(emptyDraft)
  const [editingId, setEditingId] = useState('')
  const [formStatus, setFormStatus] = useState('')
  const visibleSnippets = snippets.filter((snippet) => !snippet.archivedAt)
  const selectedProcedureSnippets = selectedProcedureId
    ? visibleSnippets.filter((snippet) => snippet.relatedProcedureIds.includes(selectedProcedureId))
    : []
  const shownSnippets = selectedProcedureSnippets.length ? selectedProcedureSnippets : visibleSnippets
  const procedureItems = data.procedures
    .filter((procedure) => procedure.workspaceId === workspace.id && !procedure.archivedAt)
    .map((procedure) => ({ id: procedure.id, label: procedure.title }))
  const serviceItems = data.services
    .filter((service) => service.workspaceId === workspace.id && !service.archivedAt)
    .map((service) => ({ id: service.id, label: service.name }))

  const updateRelation = (field: 'relatedProcedureIds' | 'relatedServiceIds', id: string, checked: boolean) => {
    const current = draft[field] ?? []
    setDraft({
      ...draft,
      [field]: checked ? [...new Set([...current, id])] : current.filter((value) => value !== id),
    })
  }

  const save = () => {
    const result = handlers.onSaveCommandSnippet(draft, workspace.id)
    if (result.ok) {
      setDraft(emptyDraft())
      setEditingId('')
      setFormStatus('Command snippet saved locally.')
    } else {
      setFormStatus('Fix validation issues before saving.')
    }
    window.setTimeout(() => setFormStatus(''), 2200)
  }

  const edit = (snippet: CommandSnippet) => {
    setEditingId(snippet.id)
    setDraft(snippet)
    setFormStatus('')
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" data-testid="command-library-panel">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 md:flex-row md:items-start">
        <div>
          <h2 className="text-xl font-semibold">Command Library</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Workspace-scoped command snippets for procedures and services. Copy only: InfraBinder never runs commands or opens remote sessions.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone="indigo">Scope: {workspace.name} only</Badge>
            <Badge tone="amber">No secrets or license keys</Badge>
            <Badge>Copy only</Badge>
          </div>
        </div>
        <Badge tone="blue">{visibleSnippets.length} snippets</Badge>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <CommandSnippetForm
          draft={draft}
          editingId={editingId}
          formStatus={formStatus}
          procedureItems={procedureItems}
          serviceItems={serviceItems}
          onDraftChange={setDraft}
          onRelationChange={updateRelation}
          onSave={save}
          onCancelEdit={() => { setDraft(emptyDraft()); setEditingId('') }}
        />
        <CommandSnippetList snippets={shownSnippets} data={data} handlers={handlers} onEdit={edit} />
      </div>
    </section>
  )
}
