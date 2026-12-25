import type { Procedure, ProcedureRun, ProcedureStep } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { normalizeProcedureSteps, procedureStepTypeLabel } from '../../lib/procedures'
import { useDocumentGenerator } from '../../components/documentGenerator'
import { Badge } from '../../components/panels/StatusBadge'
import {
  ActivityCard,
  AttachmentSection,
  DetailPanel,
  ReviewMetadataCard,
  Section,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import type { AttachmentHandlers, LifecycleHandlers, ProcedureRunHandlers } from '../../types/viewContracts'
import { entityActivity } from '../shared/viewHelpers'
import { ProcedureRunPanel } from './ProcedureRunPanel'

const reviewActions = ['Mark as reviewed', 'Mark as needs review', 'Set review interval', 'Clear review date']

export function ProcedureDetail({
  procedure,
  data,
  runs,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
  procedureRunHandlers,
}: {
  procedure: Procedure
  data: LocalFirstData
  runs: ProcedureRun[]
  onEdit: (procedure: Procedure) => void
  onArchive: (procedure: Procedure) => void
  onDelete: (procedure: Procedure) => void
  lifecycle: LifecycleHandlers<Procedure>
  attachmentHandlers: AttachmentHandlers
  procedureRunHandlers: ProcedureRunHandlers
}) {
  const steps = normalizeProcedureSteps(procedure)
  const openGenerator = useDocumentGenerator()
  return (
    <DetailPanel
      title={procedure.title}
      subtitle={`${procedure.category} - ${steps.length} steps`}
      actions={['Generate procedure doc', ...reviewActions, 'Edit', 'Archive', 'Delete']}
      actionHandlers={{
        'Generate procedure doc': () => openGenerator({ documentType: 'procedure document', scope: 'procedure', scopeId: procedure.id }),
        'Mark as reviewed': () => lifecycle.onMarkReviewed(procedure),
        'Mark as needs review': () => lifecycle.onMarkNeedsReview(procedure),
        'Set review interval': () => lifecycle.onSetReviewInterval(procedure),
        'Clear review date': () => lifecycle.onClearReviewDate(procedure),
        Edit: () => onEdit(procedure),
        Archive: () => onArchive(procedure),
        Delete: () => onDelete(procedure),
      }}
    >
      <ReviewMetadataCard item={procedure} />
      <ProcedureTextSection title="Purpose" text={procedure.purpose} />
      <ProcedureTextSection title="When to use" text={procedure.whenToUse} />
      <Section title="Requirements">{procedure.requirements.map((requirement) => <Badge key={requirement}>{requirement}</Badge>)}</Section>
      <ProcedureStepsSection steps={steps} />
      <ProcedureRunPanel key={procedure.id} procedure={procedure} runs={runs} handlers={procedureRunHandlers} />
      <ProcedureTextSection title="Verification" text={procedure.verification} />
      <Section title="Related services">{procedure.relatedServiceIds.map((id) => <Badge key={id} tone="service">{data.services.find((service) => service.id === id)?.name ?? id}</Badge>)}</Section>
      <AttachmentSection workspace={data.workspaces.find((item) => item.id === procedure.workspaceId) ?? data.workspaces[0]} data={data} linkedObjectType="procedure" linkedObjectId={procedure.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, procedure.id)} />
    </DetailPanel>
  )
}

function ProcedureTextSection({ title, text }: { title: string; text: string }) {
  return <Section title={title}><p className="text-sm leading-6 text-slate-700">{text}</p></Section>
}

function ProcedureStepsSection({ steps }: { steps: ProcedureStep[] }) {
  return (
    <Section title="Steps">
      <div className="space-y-2">
        {steps.map((step, index) => (
          <div key={step.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-6">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-indigo-700">{String(index + 1).padStart(2, '0')}</span>
              <Badge tone={step.type === 'warning' || step.type === 'rollback' ? 'amber' : step.type === 'command' ? 'blue' : 'slate'}>{procedureStepTypeLabel(step.type)}</Badge>
            </div>
            <div>{step.text}</div>
            {step.notes ? <p className="mt-1 text-xs text-slate-500">{step.notes}</p> : null}
          </div>
        ))}
      </div>
    </Section>
  )
}
