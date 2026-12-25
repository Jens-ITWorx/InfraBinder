import { useState } from 'react'
import type {
  AttachmentCategory,
  AttachmentLinkedObjectType,
  Workspace,
} from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import {
  validateAttachmentDraft,
} from '../../lib/attachments'
import {
  AttachmentFileInputs,
  AttachmentMetadataFields,
  AttachmentUploadActions,
  AttachmentUploadFeedback,
} from './AttachmentUploadFormSections'

export function AttachmentUploadForm({
  workspace,
  data,
  linkedObjectType,
  linkedObjectId,
  attachmentCount,
  handlers,
}: {
  workspace: Workspace
  data: LocalFirstData
  linkedObjectType: AttachmentLinkedObjectType
  linkedObjectId: string
  attachmentCount: number
  handlers: AttachmentHandlers
}) {
  const [file, setFile] = useState<File | null>(null)
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<AttachmentCategory>('screenshot')
  const [status, setStatus] = useState('')
  const [added, setAdded] = useState(0)
  const [dragActive, setDragActive] = useState(false)
  const draftValidation = file
    ? validateAttachmentDraft({
        workspaceId: workspace.id,
        linkedObjectType,
        linkedObjectId,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        description,
        category,
      }, data, workspace.id)
    : { errors: [], warnings: [] }

  const addAttachment = () => {
    if (!file) {
      setStatus('Choose a local file first')
      return
    }
    if (draftValidation.errors.length) {
      setStatus(draftValidation.errors[0])
      return
    }
    handlers.onCreateAttachment({ linkedObjectType, linkedObjectId, file, description, category })
    setFile(null)
    setAdded((count) => count + 1)
    setDescription('')
    setCategory('screenshot')
    setStatus(draftValidation.warnings[0] ?? 'Attachment queued for local save')
  }

  return (
    <>
      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_180px]">
        <AttachmentFileInputs key={added} file={file} dragActive={dragActive} onDragActiveChange={setDragActive} onFileChange={setFile} onCategoryChange={setCategory} />
        <AttachmentMetadataFields category={category} description={description} onCategoryChange={setCategory} onDescriptionChange={setDescription} />
      </div>

      <AttachmentUploadFeedback warning={draftValidation.warnings[0]} status={status} />
      <AttachmentUploadActions attachmentCount={attachmentCount} onAddAttachment={addAttachment} />
    </>
  )
}
