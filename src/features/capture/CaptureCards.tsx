import { useState } from 'react'
import type { CaptureNote, CaptureStatus } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import { buildCaptureSuggestions } from '../../lib/capture'
import { Badge } from '../../components/panels/StatusBadge'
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
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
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
    <button type="button" className={`min-w-[12rem] shrink-0 snap-start rounded-lg border p-3 text-left shadow-sm sm:p-4 md:min-w-0 md:shrink ${active ? 'border-indigo-200 bg-indigo-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`} onClick={onClick}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-950">{label}</div>
          <p className="mt-1 text-xs leading-5 text-slate-600">{description}</p>
        </div>
        <Badge tone={tone}>{count}</Badge>
      </div>
    </button>
  )
}
