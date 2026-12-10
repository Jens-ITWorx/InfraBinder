import type { CaptureNote, CaptureStatus } from '../../types'

export function CapturePrimaryActions({
  note,
  onConvertKnownIssue,
  onConvertProcedure,
  onMarkProcessed,
  onDismiss,
}: {
  note: CaptureNote
  onConvertKnownIssue: (note: CaptureNote) => void
  onConvertProcedure: (note: CaptureNote) => void
  onMarkProcessed: (note: CaptureNote) => void
  onDismiss: (note: CaptureNote) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      <button className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-600" onClick={() => onConvertKnownIssue(note)}>Convert to Known Issue</button>
      <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50" onClick={() => onConvertProcedure(note)}>Procedure Draft</button>
      <button className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50" onClick={() => onMarkProcessed(note)}>Mark processed</button>
      <button className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50" onClick={() => onDismiss(note)}>Dismiss</button>
    </div>
  )
}

export function CaptureRefinementActions({
  note,
  availability,
  onAddAssetNote,
  onAddServiceNote,
  onAddLocationNote,
  onAddVendorNote,
  onAddNetworkNote,
  onCreateDocumentDraft,
  onSetStatus,
  onReviewReminder,
}: {
  note: CaptureNote
  availability: { hasAsset: boolean; hasService: boolean; hasLocation: boolean; hasVendor: boolean; hasNetworkObject: boolean }
  onAddAssetNote: (note: CaptureNote) => void
  onAddServiceNote: (note: CaptureNote) => void
  onAddLocationNote: (note: CaptureNote) => void
  onAddVendorNote: (note: CaptureNote) => void
  onAddNetworkNote: (note: CaptureNote) => void
  onCreateDocumentDraft: (note: CaptureNote) => void
  onSetStatus: (note: CaptureNote, status: CaptureStatus) => void
  onReviewReminder: (note: CaptureNote) => void
}) {
  return (
    <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-slate-800">More refinement actions</summary>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-40" disabled={!availability.hasAsset} onClick={() => onAddAssetNote(note)}>Add as Asset Note</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-40" disabled={!availability.hasService} onClick={() => onAddServiceNote(note)}>Add as Service Note</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-40" disabled={!availability.hasLocation} onClick={() => onAddLocationNote(note)}>Add as Location Note</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-40" disabled={!availability.hasVendor} onClick={() => onAddVendorNote(note)}>Add as Vendor Note</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-40" disabled={!availability.hasNetworkObject} onClick={() => onAddNetworkNote(note)}>Add as Network Note</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100" onClick={() => onCreateDocumentDraft(note)}>Create Document Draft</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100" onClick={() => onSetStatus(note, 'triaged')}>Needs linking</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100" onClick={() => onSetStatus(note, 'ready_to_convert')}>Ready to convert</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100" onClick={() => onSetStatus(note, 'waiting')}>Waiting</button>
        <button className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-50" onClick={() => onReviewReminder(note)}>Mark as Review Reminder</button>
      </div>
    </details>
  )
}
