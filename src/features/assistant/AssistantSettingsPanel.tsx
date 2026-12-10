import type { ReactNode } from 'react'
import { FileText, Inbox, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AssistantTask } from '../../lib/assistant'
import { Badge } from '../../components/panels/StatusBadge'
import { FormField } from '../../components/forms/FormControls'

const assistantTaskOptions: Array<[AssistantTask, string]> = [
  ['workspace_health_summary', 'Summarize workspace health'],
  ['capture_to_known_issue', 'Draft known issue from capture'],
  ['missing_field_suggestions', 'Suggest missing-field cleanup'],
  ['procedure_improvement', 'Suggest procedure improvements'],
  ['import_note_classification', 'Classify import notes'],
  ['document_tone_rewrite', 'Outline document tone rewrite'],
]

export function AssistantSettingsPanel({
  workspace,
  task,
  captures,
  selectedCaptureId,
  redactionCount,
  excluded,
  onTaskChange,
  onCaptureChange,
  onOpenCaptureInbox,
  onOpenMissingInfo,
  onOpenDocumentGenerator,
}: {
  workspace: Workspace
  task: AssistantTask
  captures: LocalFirstData['captureNotes']
  selectedCaptureId?: string
  redactionCount: number
  excluded: string[]
  onTaskChange: (task: AssistantTask) => void
  onCaptureChange: (captureId: string) => void
  onOpenCaptureInbox: () => void
  onOpenMissingInfo: () => void
  onOpenDocumentGenerator: () => void
}) {
  return (
    <aside className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm leading-6 text-indigo-950">
        <div className="flex items-center gap-2 font-semibold"><ShieldCheck size={16} /> Local-only guardrails</div>
        <div className="mt-1">Provider: none. Context is generated inside this browser and must be reviewed by a human before any save action.</div>
      </div>

      <FormField label="Assistant task">
        <select data-testid="assistant-task-select" className="input" value={task} onChange={(event) => onTaskChange(event.target.value as AssistantTask)}>
          {assistantTaskOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </FormField>

      {task === 'capture_to_known_issue' && (
        <FormField label="Capture note">
          <select data-testid="assistant-capture-select" className="input" value={selectedCaptureId ?? ''} onChange={(event) => onCaptureChange(event.target.value)}>
            {captures.map((note) => <option key={note.id} value={note.id}>{note.title || note.rawText.slice(0, 60)}</option>)}
          </select>
        </FormField>
      )}

      <div className="space-y-2">
        <ActionButton icon={<Inbox size={15} />} label="Open Capture Inbox" onClick={onOpenCaptureInbox} />
        <ActionButton icon={<TriangleAlert size={15} />} label="Open Missing Info" onClick={onOpenMissingInfo} />
        <ActionButton icon={<FileText size={15} />} label="Open Document Generator" onClick={onOpenDocumentGenerator} />
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={redactionCount ? 'amber' : 'green'}>
            {redactionCount ? `${redactionCount} redaction types` : 'No redactions'}
          </Badge>
          <Badge tone="blue">Scope: {workspace.name} only</Badge>
          <Badge tone="slate">No attachments</Badge>
        </div>
        <ul className="mt-3 space-y-1 text-xs leading-5 text-slate-600">
          {excluded.map((item) => <li key={item}>Excluded: {item}</li>)}
        </ul>
      </div>
    </aside>
  )
}

function ActionButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={onClick}>
      {icon}
      {label}
    </button>
  )
}
