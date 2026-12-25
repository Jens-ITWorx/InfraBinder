import type { CaptureNote, CaptureStatus } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import { EmptyState } from '../../components/panels/EmptyState'
import { CaptureCard } from './CaptureCards'

export function CaptureNotesGrid({
  notes,
  data,
  workspaceId,
  selectedIds,
  focusObjectId,
  onToggleSelected,
  onLinkObject,
  onConvertKnownIssue,
  onConvertProcedure,
  onAddAssetNote,
  onAddServiceNote,
  onAddLocationNote,
  onAddVendorNote,
  onAddNetworkNote,
  onCreateDocumentDraft,
  onReviewReminder,
  onSetStatus,
  onMarkProcessed,
  onDismiss,
  attachmentHandlers,
}: {
  notes: CaptureNote[]
  data: LocalFirstData
  workspaceId: string
  selectedIds: string[]
  focusObjectId?: string
  onToggleSelected: (id: string) => void
  onLinkObject: (note: CaptureNote, objectId: string) => void
  onConvertKnownIssue: (note: CaptureNote) => void
  onConvertProcedure: (note: CaptureNote) => void
  onAddAssetNote: (note: CaptureNote) => void
  onAddServiceNote: (note: CaptureNote) => void
  onAddLocationNote: (note: CaptureNote) => void
  onAddVendorNote: (note: CaptureNote) => void
  onAddNetworkNote: (note: CaptureNote) => void
  onCreateDocumentDraft: (note: CaptureNote) => void
  onReviewReminder: (note: CaptureNote) => void
  onSetStatus: (note: CaptureNote, status: CaptureStatus) => void
  onMarkProcessed: (note: CaptureNote) => void
  onDismiss: (note: CaptureNote) => void
  attachmentHandlers: AttachmentHandlers
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {notes.map((note) => (
        <CaptureCard
          key={note.id}
          note={note}
          data={data}
          workspaceId={workspaceId}
          selected={selectedIds.includes(note.id)}
          focused={note.id === focusObjectId}
          onToggleSelected={onToggleSelected}
          onLinkObject={onLinkObject}
          onConvertKnownIssue={onConvertKnownIssue}
          onConvertProcedure={onConvertProcedure}
          onAddAssetNote={onAddAssetNote}
          onAddServiceNote={onAddServiceNote}
          onAddLocationNote={onAddLocationNote}
          onAddVendorNote={onAddVendorNote}
          onAddNetworkNote={onAddNetworkNote}
          onCreateDocumentDraft={onCreateDocumentDraft}
          onReviewReminder={onReviewReminder}
          onSetStatus={onSetStatus}
          onMarkProcessed={onMarkProcessed}
          onDismiss={onDismiss}
          attachmentHandlers={attachmentHandlers}
        />
      ))}
      {!notes.length && <EmptyState text="No captures in this filter. Use Quick add or the inline capture field to collect raw support knowledge before structuring it." />}
    </div>
  )
}
