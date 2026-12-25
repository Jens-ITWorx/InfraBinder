import { useState } from 'react'
import type { CaptureNote, CaptureStatus } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import { buildCaptureSuggestions } from '../../lib/capture'
import { captureLinkOptions, captureObjectName } from './captureHelpers'
import {
  CaptureCardHeader,
  CaptureEvidenceSection,
  CaptureLinkControl,
  CaptureLinkedObjects,
  CapturePrimaryActions,
  CaptureRawNote,
  CaptureRefinementActions,
  CaptureSuggestionPanel,
} from './CaptureCardSections'

type CaptureCardProps = {
  note: CaptureNote
  data: LocalFirstData
  workspaceId: string
  selected: boolean
  focused: boolean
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
}

export function CaptureCard({
  note,
  data,
  workspaceId,
  selected,
  focused,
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
}: CaptureCardProps) {
  const [pendingId, setPendingId] = useState('')
  const suggestions = buildCaptureSuggestions(data, workspaceId, note.rawText)
  const options = captureLinkOptions(data, workspaceId).filter((option) => !note.linkedObjectIds.includes(option.id))
  const linked = note.linkedObjectIds.map((id) => captureObjectName(data, id))
  const hasAsset = note.linkedObjectIds.some((id) => data.assets.some((asset) => asset.id === id && asset.workspaceId === workspaceId))
  const hasService = note.linkedObjectIds.some((id) => data.services.some((service) => service.id === id && service.workspaceId === workspaceId))
  const hasLocation = note.linkedObjectIds.some((id) => data.locations.some((location) => location.id === id && location.workspaceId === workspaceId))
  const hasVendor = note.linkedObjectIds.some((id) => data.vendors.some((vendor) => vendor.id === id && vendor.workspaceId === workspaceId))
  const hasNetworkObject = note.linkedObjectIds.some((id) => data.networkObjects.some((networkObject) => networkObject.id === id && networkObject.workspaceId === workspaceId))
  const refinementAvailability = { hasAsset, hasService, hasLocation, hasVendor, hasNetworkObject }
  return (
    <article id={`capture-${note.id}`} className={`rounded-lg border ${focused ? 'border-indigo-300' : 'border-slate-200'} bg-white p-4 shadow-sm sm:p-5`}>
      <CaptureCardHeader note={note} selected={selected} onToggleSelected={onToggleSelected} />
      <CaptureRawNote note={note} />
      <CaptureSuggestionPanel reason={suggestions.reason} suggestedTarget={note.suggestedTargetType ?? suggestions.suggestedTargetType ?? 'general note'} />
      <CaptureLinkedObjects linked={linked} />
      <CaptureLinkControl pendingId={pendingId} options={options} onPendingIdChange={setPendingId} onLink={() => { onLinkObject(note, pendingId); setPendingId('') }} />
      <div className="mt-4 border-t border-slate-100 pt-4">
        <CapturePrimaryActions note={note} onConvertKnownIssue={onConvertKnownIssue} onConvertProcedure={onConvertProcedure} onMarkProcessed={onMarkProcessed} onDismiss={onDismiss} />
        <CaptureRefinementActions note={note} availability={refinementAvailability} onAddAssetNote={onAddAssetNote} onAddServiceNote={onAddServiceNote} onAddLocationNote={onAddLocationNote} onAddVendorNote={onAddVendorNote} onAddNetworkNote={onAddNetworkNote} onCreateDocumentDraft={onCreateDocumentDraft} onSetStatus={onSetStatus} onReviewReminder={onReviewReminder} />
      </div>
      <CaptureEvidenceSection workspaceId={workspaceId} data={data} note={note} attachmentHandlers={attachmentHandlers} />
    </article>
  )
}

export function CaptureMetricCard({ label, count, description, tone, active = false, onClick }: { label: string; count: number; description: string; tone: 'amber' | 'slate'; active?: boolean; onClick?: () => void }) {
  return (
    // One segment of the status strip: a filter with its count; the explanation is the tooltip.
    <button type="button" className="ib-strip-filter" data-tone={tone === 'amber' && count ? 'warning' : undefined} aria-pressed={active} title={description} onClick={onClick}>
      <span className="ib-strip-filter-label">{label}</span>
      <span className="ib-strip-filter-count">{count}</span>
    </button>
  )
}
