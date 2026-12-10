import { useEffect, useState } from 'react'
import { Archive, Download } from 'lucide-react'
import type { Attachment, AttachmentCategory } from '../../types'
import type { AttachmentHandlers } from '../../types/viewContracts'
import {
  attachmentCategories,
  attachmentCategoryLabel,
  attachmentEvidenceState,
} from '../../lib/attachments'
import { loadAttachmentBlobDataUrl } from '../../lib/attachmentBlobStore'
import { formatBytes } from '../../lib/browserFiles'
import { Badge } from '../panels/StatusBadge'
import { SelectInput } from '../forms/FormControls'

export function AttachmentCard({ attachment, handlers }: { attachment: Attachment; handlers: AttachmentHandlers }) {
  const [description, setDescription] = useState(attachment.description)
  const [category, setCategory] = useState<AttachmentCategory>(attachment.category)
  const [previewUrl, setPreviewUrl] = useState('')
  const dirty = description !== attachment.description || category !== attachment.category
  const evidenceState = attachmentEvidenceState(attachment)

  useEffect(() => {
    let cancelled = false
    setPreviewUrl('')
    if (!evidenceState.isImage || !evidenceState.hasLocalBlobReference) return
    loadAttachmentBlobDataUrl(attachment).then((dataUrl) => {
      if (!cancelled && dataUrl) setPreviewUrl(dataUrl)
    }).catch(() => {
      if (!cancelled) setPreviewUrl('')
    })
    return () => {
      cancelled = true
    }
  }, [attachment, evidenceState.hasLocalBlobReference, evidenceState.isImage])

  return (
    <article className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-950">{attachment.fileName}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone="indigo">{attachmentCategoryLabel(attachment.category)}</Badge>
            <Badge>{formatBytes(attachment.fileSize)}</Badge>
            <Badge>{attachment.fileType || 'unknown type'}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => handlers.onOpenAttachment(attachment)}>
            <Download size={14} /> Open
          </button>
          <button className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50" onClick={() => handlers.onArchiveAttachment(attachment)}>
            <Archive size={14} /> Archive
          </button>
        </div>
      </div>
      {previewUrl && (
        <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <img src={previewUrl} alt={`Preview of ${attachment.fileName}`} className="h-32 max-h-48 w-full object-contain" loading="lazy" />
        </div>
      )}
      {evidenceState.blobWarning && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
          {evidenceState.blobWarning}
        </div>
      )}
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_180px]">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">Description</span>
          <input className="input" value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <SelectInput
          label="Category"
          value={category}
          onChange={(value) => setCategory(value as AttachmentCategory)}
          options={attachmentCategories.map((item) => [item, attachmentCategoryLabel(item)])}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500">Stored locally in browser data. JSON backups export metadata only.</span>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50" disabled={!dirty} onClick={() => handlers.onUpdateAttachment(attachment, { description, category })}>
          Save metadata
        </button>
      </div>
    </article>
  )
}
