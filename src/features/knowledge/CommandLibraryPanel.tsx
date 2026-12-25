import { useEffect, useRef, useState } from 'react'
import type { CommandSnippet, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { CommandSnippetHandlers } from '../../types/viewContracts'
import type { ObjectFocus } from '../../lib/objectFocus'
import { Badge } from '../../components/panels/StatusBadge'
import { CommandSnippetForm } from './CommandSnippetForm'
import { CommandSnippetList } from './CommandSnippetList'
import { useTransientText } from '../../lib/transientText'

export function CommandLibraryPanel({
  workspace,
  data,
  snippets,
  selectedProcedureId,
  snippetFocus,
  handlers,
}: {
  workspace: Workspace
  data: LocalFirstData
  snippets: CommandSnippet[]
  selectedProcedureId?: string
  snippetFocus?: ObjectFocus
  handlers: CommandSnippetHandlers
}) {
  const emptyDraft = (): Partial<CommandSnippet> => ({
    workspaceId: workspace.id,
    title: '',
    platform: 'powershell',
    command: '',
    description: '',
    riskLevel: 'medium',
    relatedServiceIds: [],
    tagIds: [],
  })
  const [draft, setDraft] = useState<Partial<CommandSnippet>>(emptyDraft)
  // A new snippet belongs to the open procedure until the user picks procedures.
  const shownDraft = { ...draft, relatedProcedureIds: draft.relatedProcedureIds ?? (selectedProcedureId ? [selectedProcedureId] : []) }
  const [editingId, setEditingId] = useState('')
  const [formStatus, showFormStatus] = useTransientText()
  const visibleSnippets = snippets.filter((snippet) => !snippet.archivedAt)
  const selectedProcedureSnippets = selectedProcedureId
    ? visibleSnippets.filter((snippet) => snippet.relatedProcedureIds.includes(selectedProcedureId))
    : []
  const relevantSnippets = selectedProcedureSnippets.length ? selectedProcedureSnippets : visibleSnippets
  const focusedSnippet = visibleSnippets.find((snippet) => snippet.id === snippetFocus?.objectId)
  const shownSnippets = focusedSnippet ? [focusedSnippet, ...relevantSnippets.filter((snippet) => snippet !== focusedSnippet)] : relevantSnippets
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (snippetFocus) panel.current?.scrollIntoView({ block: 'start' })
  }, [snippetFocus])
  const procedureItems = data.procedures
    .filter((procedure) => procedure.workspaceId === workspace.id && !procedure.archivedAt)
    .map((procedure) => ({ id: procedure.id, label: procedure.title }))
  const serviceItems = data.services
    .filter((service) => service.workspaceId === workspace.id && !service.archivedAt)
    .map((service) => ({ id: service.id, label: service.name }))

  const updateRelation = (field: 'relatedProcedureIds' | 'relatedServiceIds', id: string, checked: boolean) => {
    const current = shownDraft[field] ?? []
    setDraft({
      ...draft,
      [field]: checked ? [...new Set([...current, id])] : current.filter((value) => value !== id),
    })
  }

  const save = () => {
    const result = handlers.onSaveCommandSnippet(shownDraft, workspace.id)
    if (result.ok) {
      setDraft(emptyDraft())
      setEditingId('')
      showFormStatus('Command snippet saved locally.')
    } else {
      showFormStatus('Fix validation issues before saving.')
    }
  }

  const edit = (snippet: CommandSnippet) => {
    setEditingId(snippet.id)
    setDraft(snippet)
    showFormStatus('')
  }

  return (
    <section ref={panel} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" data-testid="command-library-panel">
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
          draft={shownDraft}
          editingId={editingId}
          formStatus={formStatus}
          procedureItems={procedureItems}
          serviceItems={serviceItems}
          onDraftChange={(next) => setDraft({ ...next, relatedProcedureIds: draft.relatedProcedureIds })}
          onRelationChange={updateRelation}
          onSave={save}
          onCancelEdit={() => { setDraft(emptyDraft()); setEditingId('') }}
        />
        <CommandSnippetList snippets={shownSnippets} data={data} handlers={handlers} onEdit={edit} />
      </div>
    </section>
  )
}
