import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { QuickCaptureInput } from '../../types/captureContracts'
import { buildCaptureSuggestions } from '../../lib/capture'

export function CaptureComposer({
  workspace,
  data,
  draft,
  onDraftChange,
  onAddNote,
}: {
  workspace: Workspace
  data: LocalFirstData
  draft: string
  onDraftChange: (draft: string) => void
  onAddNote: (note: QuickCaptureInput) => void
}) {
  const submitDraft = () => {
    if (!draft.trim()) return
    const suggestions = buildCaptureSuggestions(data, workspace.id, draft)
    onAddNote({ rawText: draft.trim(), captureType: suggestions.captureType, linkedObjectIds: suggestions.linkedObjectIds })
    onDraftChange('')
  }
  return (
    <form className="mb-5 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4" onSubmit={(event) => { event.preventDefault(); submitDraft() }}>
      <textarea className="input min-h-24" value={draft} onChange={(event) => onDraftChange(event.target.value)} placeholder="Example: LP-MAG-02 hangs after power loss, clearing queue helps, IP 192.168.40.22" aria-label="New capture note" />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-slate-500">Suggested from local workspace data</div>
        <button className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white">Add capture</button>
      </div>
    </form>
  )
}
