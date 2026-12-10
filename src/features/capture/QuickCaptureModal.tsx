import { useId, useState } from 'react'
import { X } from 'lucide-react'
import type { AttachmentCategory, CaptureNote, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { QuickCaptureInput } from '../../types/captureContracts'
import { buildCaptureSuggestions } from '../../lib/capture'
import { attachmentCategories, attachmentCategoryLabel } from '../../lib/attachments'
import {
  SelectInput,
  TextAreaInput,
  TextInput,
} from '../../components/forms/FormControls'
import {
  captureLinkOptions,
  captureObjectName,
} from './captureHelpers'

type QuickCaptureModalProps = {
  workspace: Workspace
  data: LocalFirstData
  onClose: () => void
  onSave: (note: QuickCaptureInput) => void
}

export function QuickCaptureModal({ workspace, data, onClose, onSave }: QuickCaptureModalProps) {
  const titleId = useId()
  const [title, setTitle] = useState('')
  const [rawText, setRawText] = useState('')
  const [captureType, setCaptureType] = useState<CaptureNote['captureType']>('raw_note')
  const [linkedObjectId, setLinkedObjectId] = useState('')
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  const [attachmentDescription, setAttachmentDescription] = useState('')
  const [attachmentCategory, setAttachmentCategory] = useState<AttachmentCategory>('screenshot')
  const suggestions = buildCaptureSuggestions(data, workspace.id, rawText)
  const linkOptions = captureLinkOptions(data, workspace.id)
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="quick-capture-dialog">
      <form className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 shadow-2xl" onSubmit={(event) => { event.preventDefault(); if (rawText.trim()) onSave({ title, rawText: rawText.trim(), captureType: captureType === 'raw_note' ? suggestions.captureType : captureType, linkedObjectIds: linkedObjectId ? [linkedObjectId] : suggestions.linkedObjectIds, attachmentFile: attachmentFile ?? undefined, attachmentDescription, attachmentCategory }) }}>
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="font-semibold">Quick capture for {workspace.name}</h2>
          <button type="button" className="rounded-md p-2 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Close quick capture"><X size={18} /></button>
        </div>
        <TextInput label="Title optional" value={title} onChange={setTitle} />
        <TextAreaInput label="Raw note" value={rawText} onChange={setRawText} />
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectInput label="Capture type" value={captureType} onChange={(value) => setCaptureType(value as CaptureNote['captureType'])} options={[
            ['raw_note', 'Raw note'],
            ['asset_info', 'Asset info'],
            ['known_issue_candidate', 'Known issue candidate'],
            ['procedure_idea', 'Procedure idea'],
            ['service_note', 'Service note'],
            ['location_note', 'Location note'],
            ['review_reminder', 'Review reminder'],
          ]} />
          <SelectInput label="Optional linked object" value={linkedObjectId} onChange={setLinkedObjectId} options={[['', 'Use local suggestion'], ...linkOptions.map((option) => [option.id, `${option.label} - ${option.type}`] as [string, string])]} />
        </div>
        <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-950">
          <div className="font-semibold">Suggested from local workspace data</div>
          <div>Type: {suggestions.captureType.replaceAll('_', ' ')}. Links: {suggestions.linkedObjectIds.map((id) => captureObjectName(data, id)).join(', ') || 'none'}.</div>
        </div>
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs font-semibold uppercase text-slate-500">Optional evidence</div>
          <input
            data-testid="quick-capture-file-input"
            className="mt-2 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            type="file"
            aria-label="Quick capture evidence file"
            onChange={(event) => setAttachmentFile(event.target.files?.[0] ?? null)}
          />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <SelectInput
              label="Evidence category"
              value={attachmentCategory}
              onChange={(value) => setAttachmentCategory(value as AttachmentCategory)}
              options={attachmentCategories.map((item) => [item, attachmentCategoryLabel(item)])}
            />
            <TextInput label="Evidence description" value={attachmentDescription} onChange={setAttachmentDescription} />
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-500">{attachmentFile ? `${attachmentFile.name} will be attached to this capture.` : 'Attach a screenshot, photo or small evidence file if it helps later refinement.'}</p>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium" onClick={onClose}>Cancel</button>
          <button className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white">Save capture</button>
        </div>
      </form>
    </div>
  )
}
