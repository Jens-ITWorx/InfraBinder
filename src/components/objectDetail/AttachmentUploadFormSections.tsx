import { Plus } from 'lucide-react'
import type { AttachmentCategory } from '../../types'
import {
  attachmentCategories,
  attachmentCategoryLabel,
} from '../../lib/attachments'
import { Badge } from '../panels/StatusBadge'
import { SelectInput } from '../forms/FormControls'
import { allowSameFileAgain } from '../../lib/browserFiles'

export function AttachmentFileInputs({
  file,
  dragActive,
  onDragActiveChange,
  onFileChange,
  onCategoryChange,
}: {
  file: File | null
  dragActive: boolean
  onDragActiveChange: (active: boolean) => void
  onFileChange: (file: File | null) => void
  onCategoryChange: (category: AttachmentCategory) => void
}) {
  return (
    <>
      <label
        className={`block rounded-lg border border-dashed p-3 ${dragActive ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 bg-slate-50'}`}
        onDragOver={(event) => {
          event.preventDefault()
          onDragActiveChange(true)
        }}
        onDragLeave={() => onDragActiveChange(false)}
        onDrop={(event) => {
          event.preventDefault()
          onDragActiveChange(false)
          onFileChange(event.dataTransfer.files?.[0] ?? null)
        }}
      >
        <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">Local file</span>
        <input
          data-testid="attachment-file-input"
          className="block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          type="file" onClick={allowSameFileAgain}
          onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
        />
        <span className="mt-2 block text-xs text-slate-500">{file ? `Selected: ${file.name}` : 'Drop a file here or browse from this device.'}</span>
      </label>
      <label className="block rounded-lg border border-dashed border-indigo-200 bg-indigo-50 p-3">
        <span className="mb-1 block text-xs font-semibold uppercase text-indigo-700">Camera / photo</span>
        <input
          data-testid="attachment-camera-input"
          className="block w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm"
          type="file" onClick={allowSameFileAgain}
          accept="image/*"
          capture="environment"
          onChange={(event) => {
            onFileChange(event.target.files?.[0] ?? null)
            onCategoryChange('asset_photo')
          }}
        />
        <span className="mt-2 block text-xs text-indigo-800">On mobile this can open the camera. Files still stay in local browser storage.</span>
      </label>
    </>
  )
}

export function AttachmentMetadataFields({
  category,
  description,
  onCategoryChange,
  onDescriptionChange,
}: {
  category: AttachmentCategory
  description: string
  onCategoryChange: (category: AttachmentCategory) => void
  onDescriptionChange: (description: string) => void
}) {
  return (
    <>
      <SelectInput
        label="Category"
        value={category}
        onChange={(value) => onCategoryChange(value as AttachmentCategory)}
        options={attachmentCategories.map((item) => [item, attachmentCategoryLabel(item)])}
      />
      <label className="block lg:col-span-3">
        <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">Description</span>
        <textarea
          className="min-h-20 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400"
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="What does this file prove or clarify for support?"
        />
      </label>
    </>
  )
}

export function AttachmentUploadFeedback({
  warning,
  status,
}: {
  warning?: string
  status: string
}) {
  return (
    <>
      {warning && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
          {warning}
        </div>
      )}
      {!!status && <div className="mt-3 text-xs font-medium text-slate-600" role="status">{status}</div>}
    </>
  )
}

export function AttachmentUploadActions({
  attachmentCount,
  onAddAttachment,
}: {
  attachmentCount: number
  onAddAttachment: () => void
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button data-testid="add-attachment" className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" onClick={onAddAttachment}>
        <Plus size={15} /> Add attachment
      </button>
      <Badge>{attachmentCount} attached</Badge>
    </div>
  )
}
