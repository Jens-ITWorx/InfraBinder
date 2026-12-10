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
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="attachment-cleanup-title">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-2xl">
        <h2 id="attachment-cleanup-title" className="text-lg font-semibold text-slate-950">Clean orphaned attachment blobs?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This removes {orphanedCount} local blob record(s) that no longer have attachment metadata. Current attachment metadata is not changed.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={onCancel}>Cancel</button>
          <button type="button" className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600" onClick={onConfirm}>Clean orphaned blobs</button>
        </div>
      </div>
    </div>
  )
}
