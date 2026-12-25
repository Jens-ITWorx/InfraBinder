import { useMemo, useState } from 'react'
import type { CommandSnippet, Procedure, ProcedureRun, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { EmptyState } from '../../components/panels/EmptyState'
import { CollectionInsights } from '../../components/panels/CollectionInsights'
import {
  ObjectRow,
  SplitObjectView,
  type ObjectListGroup,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import type { AttachmentHandlers, CommandSnippetHandlers, LifecycleHandlers, ProcedureRunHandlers } from '../../types/viewContracts'
import type { ObjectFocus } from '../../lib/objectFocus'
import { CommandLibraryPanel } from './CommandLibraryPanel'
import { ProcedureDetail } from './ProcedureDetail'
import { useObjectFocus } from '../shared/useObjectFocus'

type ProceduresViewProps = {
  workspace: Workspace
  data: LocalFirstData
  procedures: Procedure[]
  runs: ProcedureRun[]
  commandSnippets: CommandSnippet[]
  onCreate: () => void
  onEdit: (procedure: Procedure) => void
  onArchive: (procedure: Procedure) => void
  onDelete: (procedure: Procedure) => void
  lifecycle: LifecycleHandlers<Procedure>
  attachmentHandlers: AttachmentHandlers
  procedureRunHandlers: ProcedureRunHandlers
  commandSnippetHandlers: CommandSnippetHandlers
  objectFocus?: ObjectFocus
  snippetFocus?: ObjectFocus
}

export function ProceduresView({
  workspace,
  data,
  procedures,
  runs,
  commandSnippets,
  onCreate,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
  procedureRunHandlers,
  commandSnippetHandlers,
  objectFocus,
  snippetFocus,
}: ProceduresViewProps) {
  const [selectedId, setSelectedId] = useState(procedures[0]?.id ?? '')
  const selected = procedures.find((procedure) => procedure.id === selectedId) ?? procedures[0]
  const groups = useMemo(() => procedureGroups(procedures), [procedures])
  const averageQuality = procedures.length ? procedures.reduce((sum, procedure) => sum + procedure.qualityScore, 0) / procedures.length : 0
  const completedRuns = runs.filter((run) => run.status === 'completed').length
  useObjectFocus(objectFocus, procedures, setSelectedId)
  return (
    <div className="space-y-5">
      <SplitObjectView
        title="Procedures"
        description={`Readable support and infrastructure procedures for ${workspace.name}.`}
        list={procedures}
        listGroups={groups}
        listSummary={`${procedures.length} procedures`}
        overview={<CollectionInsights score={averageQuality} scoreLabel="Runbook quality" detail="Average procedure coverage" totalLabel="Procedures" totalValue={procedures.length} secondaryLabel="Completed runs" secondaryValue={completedRuns} segments={procedureSegments(procedures)} />}
        emptyListText="No procedures documented yet."
        selectedId={selected?.id}
        getId={(procedure) => procedure.id}
        renderRow={(procedure) => <ObjectRow type="Procedure" title={procedure.title} meta={`${procedure.category} - ${procedure.steps.length} steps`} quality={procedure.qualityScore} selected={procedure.id === selected?.id} />}
        onSelect={setSelectedId}
        onAdd={onCreate}
        detail={selected ? <ProcedureDetail procedure={selected} data={data} runs={runs.filter((run) => run.procedureId === selected.id)} onEdit={onEdit} onArchive={onArchive} onDelete={onDelete} lifecycle={lifecycle} attachmentHandlers={attachmentHandlers} procedureRunHandlers={procedureRunHandlers} /> : <EmptyState text="No procedures documented yet. Add repeatable support steps so handovers and runbooks stay useful." action={<button type="button" className="ib-primary-button" onClick={onCreate}>Add procedure</button>} />}
      />
      <CommandLibraryPanel workspace={workspace} data={data} snippets={commandSnippets} selectedProcedureId={selected?.id} snippetFocus={snippetFocus} handlers={commandSnippetHandlers} />
    </div>
  )
}

function procedureSegments(procedures: Procedure[]) {
  return [
    { label: 'Ready', value: procedures.filter((procedure) => procedure.qualityScore >= 80).length, tone: 'emerald' as const },
    { label: 'Improve', value: procedures.filter((procedure) => procedure.qualityScore >= 60 && procedure.qualityScore < 80).length, tone: 'amber' as const },
    { label: 'Incomplete', value: procedures.filter((procedure) => procedure.qualityScore < 60).length, tone: 'rose' as const },
  ]
}

function procedureGroups(procedures: Procedure[]): ObjectListGroup<Procedure>[] {
  const categories = [...new Set(procedures.map((procedure) => procedure.category || 'Uncategorized'))].sort((a, b) => a.localeCompare(b))
  return categories.map((category) => ({
    id: category,
    title: category,
    description: 'Procedures grouped by operational category for faster handover and support lookup.',
    items: procedures.filter((procedure) => (procedure.category || 'Uncategorized') === category),
  }))
}
