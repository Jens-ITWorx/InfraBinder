import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { QuickCaptureInput } from '../../types/captureContracts'
import type { CaptureSaveResult } from '../../lib/captureTypes'
import { CaptureError, CaptureLinks } from '../shared/CaptureLinks'
import { useCaptureDraft } from '../shared/useCaptureDraft'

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
  onAddNote: (note: QuickCaptureInput) => Promise<CaptureSaveResult>
}) {
  const capture = useCaptureDraft({ data, workspaceId: workspace.id, text: draft, onSave: onAddNote })
  const submitDraft = async () => {
    if (await capture.save({ captureType: capture.suggestions.captureType })) onDraftChange('')
  }
  return (
    <form className="mb-5 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4" onSubmit={(event) => { event.preventDefault(); void submitDraft() }}>
      <textarea className="input min-h-24" value={draft} onChange={(event) => onDraftChange(event.target.value)} placeholder="Example: LP-MAG-02 hangs after power loss, clearing queue helps, IP 192.168.40.22" aria-label="New capture note" />
      <CaptureError text={capture.error} />
      <CaptureLinks data={data} ids={capture.suggestedIds} onRemove={capture.removeLink} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-slate-500">Suggested from local workspace data</div>
        <button className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" disabled={capture.saving}>Add capture</button>
      </div>
    </form>
  )
}
