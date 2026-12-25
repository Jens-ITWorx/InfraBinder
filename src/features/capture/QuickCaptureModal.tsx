import { useId, useState } from 'react'
import { X } from 'lucide-react'
import type { AttachmentCategory, CaptureNote, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { QuickCaptureInput } from '../../types/captureContracts'
import type { CaptureSaveResult } from '../../lib/captureTypes'
import { attachmentCategories, attachmentCategoryLabel } from '../../lib/attachments'
import {
  SelectInput,
  TextAreaInput,
  TextInput,
} from '../../components/forms/FormControls'
import { ModalFrame } from '../../components/dialogs/ModalFrame'
import { CaptureError, CaptureLinks } from '../shared/CaptureLinks'
import { useCaptureDraft } from '../shared/useCaptureDraft'
import { captureLinkOptions } from './captureHelpers'
import { allowSameFileAgain } from '../../lib/browserFiles'

type QuickCaptureModalProps = {
  workspace: Workspace
  data: LocalFirstData
  onClose: () => void
  /** Closes the dialog itself once the capture is saved; a refusal is shown here with the text intact. */
  onSave: (note: QuickCaptureInput) => Promise<CaptureSaveResult>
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
  const { suggestions, ...capture } = useCaptureDraft({ data, workspaceId: workspace.id, text: rawText, linkedId: linkedObjectId, onSave })
  const linkOptions = captureLinkOptions(data, workspace.id)
  return (
    <ModalFrame labelledBy={titleId} testId="quick-capture-dialog" panelClassName="max-w-lg p-5" initialFocus="textarea" onCancel={rawText.trim() || attachmentFile ? undefined : onClose}>
      <form onSubmit={(event) => { event.preventDefault(); void capture.save({ title, captureType: captureType === 'raw_note' ? suggestions.captureType : captureType, attachmentFile: attachmentFile ?? undefined, attachmentDescription, attachmentCategory }) }}>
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
          <SelectInput label="Optional linked object" value={linkedObjectId} onChange={setLinkedObjectId} options={[['', 'No extra link'], ...linkOptions.map((option) => [option.id, `${option.label} - ${option.type}`] as [string, string])]} />
        </div>
        <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-950">
          <div className="font-semibold">Suggested from local workspace data</div>
          <div>Type: {suggestions.captureType.replaceAll('_', ' ')}.{!capture.suggestedIds.length && ' No links suggested.'}</div>
          <CaptureLinks data={data} ids={capture.suggestedIds} onRemove={capture.removeLink} />
        </div>
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs font-semibold uppercase text-slate-500">Optional evidence</div>
          <input
            data-testid="quick-capture-file-input"
            className="mt-2 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            type="file" onClick={allowSameFileAgain}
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
        <CaptureError text={capture.error} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium" onClick={onClose}>Cancel</button>
          <button className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" disabled={capture.saving}>Save capture</button>
        </div>
      </form>
    </ModalFrame>
  )
}
