import { ModalFrame } from '../../components/dialogs/ModalFrame'

export function AttachmentCleanupDialog({
  orphanedCount,
  onCancel,
  onConfirm,
}: {
  orphanedCount: number
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <ModalFrame labelledBy="attachment-cleanup-title" testId="attachment-cleanup-dialog" onCancel={onCancel}>
        <h2 id="attachment-cleanup-title" className="text-lg font-semibold text-slate-950">Clean orphaned attachment blobs?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This removes {orphanedCount} local blob record(s) that no longer have attachment metadata. Current attachment metadata is not changed.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={onCancel}>Cancel</button>
          <button type="button" className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600" onClick={onConfirm}>Clean orphaned blobs</button>
        </div>
    </ModalFrame>
  )
}
