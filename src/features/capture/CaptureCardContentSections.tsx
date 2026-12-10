import type { CaptureNote } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import { formatRelativeTime } from '../../lib/browserFiles'
import { captureTitle } from '../../lib/capture'
import { Badge } from '../../components/panels/StatusBadge'
import { AttachmentSection } from '../../components/objectDetail/ObjectDetailPrimitives'
import type { CaptureLinkOption } from './captureHelpers'

export function CaptureCardHeader({
  note,
  selected,
  onToggleSelected,
}: {
  note: CaptureNote
  selected: boolean
  onToggleSelected: (id: string) => void
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <input type="checkbox" className="mt-1 h-4 w-4 rounded border-slate-300" checked={selected} onChange={() => onToggleSelected(note.id)} aria-label={`Select ${captureTitle(note)}`} />
        <div className="min-w-0">
          <h2 className="font-semibold text-slate-950">{captureTitle(note)}</h2>
          <div className="mt-1 text-xs text-slate-500">Captured {formatRelativeTime(note.createdAt ?? note.updatedAt ?? new Date().toISOString())}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="amber">{note.captureType.replaceAll('_', ' ')}</Badge>
        <Badge>{note.status}</Badge>
      </div>
    </div>
  )
}

export function CaptureRawNote({ note }: { note: CaptureNote }) {
  return (
    <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3" open={note.rawText.length < 220}>
      <summary className="cursor-pointer text-sm font-semibold text-slate-800">Captured note</summary>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{note.rawText}</p>
    </details>
  )
}

export function CaptureSuggestionPanel({
  reason,
  suggestedTarget,
}: {
  reason: string
  suggestedTarget: string
}) {
  return (
    <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-950">
      <div className="font-semibold">Suggested from local workspace data</div>
      <div>{reason}. Suggested target: {suggestedTarget}.</div>
    </div>
  )
}

export function CaptureLinkedObjects({ linked }: { linked: string[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {linked.length ? linked.map((item) => <Badge key={item} tone="blue">{item}</Badge>) : <Badge>No linked objects</Badge>}
    </div>
  )
}

export function CaptureLinkControl({
  pendingId,
  options,
  onPendingIdChange,
  onLink,
}: {
  pendingId: string
  options: CaptureLinkOption[]
  onPendingIdChange: (id: string) => void
  onLink: () => void
}) {
  return (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
      <select className="input min-w-0 flex-1" value={pendingId} onChange={(event) => onPendingIdChange(event.target.value)}>
        <option value="">Link object...</option>
        {options.map((option) => <option key={option.id} value={option.id}>{option.label} - {option.type}</option>)}
      </select>
      <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-40" disabled={!pendingId} onClick={onLink}>Link object</button>
    </div>
  )
}

export function CaptureEvidenceSection({
  workspaceId,
  data,
  note,
  attachmentHandlers,
}: {
  workspaceId: string
  data: LocalFirstData
  note: CaptureNote
  attachmentHandlers: AttachmentHandlers
}) {
  return (
    <details className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold text-slate-800">Evidence attachments</summary>
      <div className="mt-3">
        <AttachmentSection workspace={data.workspaces.find((item) => item.id === workspaceId) ?? data.workspaces[0]} data={data} linkedObjectType="captureNote" linkedObjectId={note.id} handlers={attachmentHandlers} />
      </div>
    </details>
  )
}
