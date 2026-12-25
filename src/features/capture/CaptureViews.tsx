import type { CaptureNote, CaptureStatus, Workspace } from '../../types'
import type { AttachmentHandlers } from '../../types/viewContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import type { QuickCaptureInput } from '../../types/captureContracts'
import type { CaptureSaveResult } from '../../lib/captureTypes'
import type { ObjectFocus } from '../../lib/objectFocus'
import { PageHeader } from '../../components/panels/PageHeader'
import {
  CaptureBulkActionsPanel,
  CaptureComposer,
  CaptureFiltersPanel,
  CaptureMetricStrip,
  CaptureTriageBoardPanel,
} from './CaptureInboxPanels'
import { CaptureNotesGrid } from './CaptureNotesGrid'
import { useCaptureInboxState } from './useCaptureInboxState'

type CaptureInboxViewProps = {
  workspace: Workspace
  data: LocalFirstData
  notes: CaptureNote[]
  objectFocus?: ObjectFocus
  onAddNote: (note: QuickCaptureInput) => Promise<CaptureSaveResult>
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
  onBulkDismiss: (ids: string[]) => void
  onBulkAddTag: (ids: string[], tagId: string) => void
  onBulkAssignObject: (ids: string[], objectId: string) => void
  onBulkReviewReminder: (ids: string[]) => void
  onBulkProcessAsNotes: (ids: string[]) => void
  attachmentHandlers: AttachmentHandlers
}

export function CaptureInboxView({
  workspace,
  data,
  notes,
  objectFocus,
  onAddNote,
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
  onBulkDismiss,
  onBulkAddTag,
  onBulkAssignObject,
  onBulkReviewReminder,
  onBulkProcessAsNotes,
  attachmentHandlers,
}: CaptureInboxViewProps) {
  const inbox = useCaptureInboxState({ workspace, data, notes, objectFocus })
  return (
    <section>
      <PageHeader title="Capture Inbox" description={`Fast raw support/documentation capture for ${workspace.name}. Suggested from local workspace data; no AI or backend required.`} />
      <CaptureComposer workspace={workspace} data={data} draft={inbox.draft} onDraftChange={inbox.setDraft} onAddNote={onAddNote} />
      <CaptureMetricStrip board={inbox.board} statusFilter={inbox.statusFilter} onStatusFilterChange={inbox.setStatusFilter} />
      <CaptureTriageBoardPanel workspace={workspace} board={inbox.board} onStatusFilterChange={inbox.setStatusFilter} />
      <CaptureFiltersPanel statusFilter={inbox.statusFilter} typeFilter={inbox.typeFilter} onStatusFilterChange={inbox.setStatusFilter} onTypeFilterChange={inbox.setTypeFilter} />
      <CaptureBulkActionsPanel
        workspace={workspace}
        selectedIds={inbox.selectedIds}
        visibleIds={inbox.visibleIds}
        visibleSelectedCount={inbox.visibleSelected.length}
        allVisibleSelected={inbox.allVisibleSelected}
        open={inbox.bulkPanelOpen}
        bulkTagId={inbox.bulkTagId}
        bulkObjectId={inbox.bulkObjectId}
        workspaceTags={inbox.workspaceTags}
        bulkObjectOptions={inbox.bulkObjectOptions}
        onSelectedIdsChange={inbox.setSelectedIds}
        onOpenChange={inbox.setBulkPanelOpen}
        onBulkTagIdChange={inbox.setBulkTagId}
        onBulkObjectIdChange={inbox.setBulkObjectId}
        onBulkDismiss={onBulkDismiss}
        onBulkAddTag={onBulkAddTag}
        onBulkAssignObject={onBulkAssignObject}
        onBulkReviewReminder={onBulkReviewReminder}
        onBulkProcessAsNotes={onBulkProcessAsNotes}
      />
      <CaptureNotesGrid
        notes={inbox.filtered}
        data={data}
        workspaceId={workspace.id}
        selectedIds={inbox.selectedIds}
        focusObjectId={objectFocus?.objectId}
        onToggleSelected={inbox.toggleSelected}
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
    </section>
  )
}

export { QuickCaptureModal } from './QuickCaptureModal'
