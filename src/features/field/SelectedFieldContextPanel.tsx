import { Copy, FileText } from 'lucide-react'
import type { Procedure, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import { AttachmentSection } from '../../components/objectDetail/ObjectDetailPrimitives'
import { EmptyState } from '../../components/panels/EmptyState'
import { normalizeProcedureSteps } from '../../lib/procedures'
import { byWorkspace, getLocationName, getSiteName } from '../../lib/workspaceSelectors'
import { fieldTargetName, type FieldTarget } from './FieldModeTypes'

export function SelectedFieldContextPanel({
  workspace,
  data,
  activeTarget,
  attachmentHandlers,
  onCopyDocument,
}: {
  workspace: Workspace
  data: LocalFirstData
  activeTarget: FieldTarget | null
  attachmentHandlers: AttachmentHandlers
  onCopyDocument: (target: FieldTarget) => void
}) {
  return (
    <aside id="field-context" className="space-y-4" style={{ scrollMarginTop: '5rem' }}>
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <FileText size={17} className="text-indigo-700" />
          <h2 className="text-sm font-semibold text-slate-950">Selected field context</h2>
        </div>
        {activeTarget ? (
          <div className="mt-3 space-y-3">
            <h3 className="text-base font-semibold text-slate-950">{fieldTargetName(activeTarget)}</h3>
            <FieldFacts data={data} target={activeTarget} />
            {activeTarget.type === 'procedure' && <FieldSteps procedure={activeTarget.item} />}
            <button className="ib-secondary-button min-h-11 w-full" onClick={() => onCopyDocument(activeTarget)}>
              <Copy size={15} /> Copy compact Markdown
            </button>
          </div>
        ) : <EmptyState text="Select an asset, procedure or location to read it here, attach evidence and copy compact documentation." />}
      </section>
      {activeTarget && (
        <AttachmentSection
          workspace={workspace}
          data={data}
          linkedObjectType={activeTarget.type}
          linkedObjectId={activeTarget.item.id}
          handlers={attachmentHandlers}
        />
      )}
    </aside>
  )
}

function FieldFacts({ data, target }: { data: LocalFirstData; target: FieldTarget }) {
  const facts = fieldFacts(data, target).filter(([, value]) => value)
  return (
    <dl className="space-y-2 text-base text-slate-700">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm font-medium text-slate-500">{label}</dt>
          <dd className="whitespace-pre-wrap break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function FieldSteps({ procedure }: { procedure: Procedure }) {
  const steps = normalizeProcedureSteps(procedure)
  if (!steps.length) return <p className="text-sm text-slate-500">This procedure has no steps yet.</p>
  return (
    <ol className="space-y-3 text-base leading-6 text-slate-800" data-testid="field-procedure-steps">
      {steps.map((step, index) => (
        <li key={step.id} className="flex gap-3">
          <span className="font-semibold text-indigo-700">{index + 1}</span>
          <div className="min-w-0 whitespace-pre-wrap break-words">
            {step.type !== 'instruction' && <div className={`text-sm font-medium capitalize ${step.type === 'warning' ? 'text-rose-700' : 'text-slate-500'}`}>{step.type}</div>}
            {step.text}
            {step.notes && <div className="mt-1 text-sm text-slate-500">{step.notes}</div>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function fieldFacts(data: LocalFirstData, target: FieldTarget): [string, string][] {
  if (target.type === 'procedure') {
    const { whenToUse, requirements, verification, escalation } = target.item
    return [['When to use', whenToUse], ['Needed', requirements.join('\n')], ['Check afterwards', verification], ['Escalation', escalation]]
  }
  if (target.type === 'asset') {
    const { assetTag, serialNumber, ipAddress, macAddress, locationId, siteId, notes } = target.item
    const place = [siteId && getSiteName(data, siteId), locationId && getLocationName(data, locationId)].filter(Boolean).join(', ')
    return [['Asset tag', assetTag], ['Serial number', serialNumber], ['IP address', ipAddress], ['MAC address', macAddress], ['Place', place], ['Notes', notes]]
  }
  const { id, workspaceId, siteId, floor, room, notes } = target.item
  const assets = byWorkspace(data.assets, workspaceId).filter((asset) => asset.locationId === id).map((asset) => asset.name).join('\n')
  return [['Place', [getSiteName(data, siteId), floor, room].filter(Boolean).join(', ')], ['Assets here', assets], ['Notes', notes]]
}
