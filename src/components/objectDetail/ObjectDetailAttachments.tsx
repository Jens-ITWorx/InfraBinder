import { ChevronDown, Paperclip } from 'lucide-react'
import { useState } from 'react'
import type {
  AttachmentLinkedObjectType,
  Workspace,
} from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import {
  filterAttachmentsForObject,
} from '../../lib/attachments'
import { EmptyState } from '../panels/EmptyState'
import { AttachmentUploadForm } from './AttachmentUploadForm'
import { AttachmentCard } from './AttachmentCard'

export { AttachmentCard } from './AttachmentCard'

export function AttachmentSection({
  workspace,
  data,
  linkedObjectType,
  linkedObjectId,
  handlers,
}: {
  workspace: Workspace
  data: LocalFirstData
  linkedObjectType: AttachmentLinkedObjectType
  linkedObjectId: string
  handlers: AttachmentHandlers
}) {
  const attachments = filterAttachmentsForObject(data, workspace.id, linkedObjectType, linkedObjectId)
  const [open, setOpen] = useState(attachments.length > 0)

  return (
    <details className="group rounded-lg border border-slate-200 bg-white shadow-sm" data-testid={`attachments-${linkedObjectType}-${linkedObjectId}`} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 marker:content-none">
        <Paperclip size={15} className="shrink-0 text-slate-500" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-950">Attachments</span>
        <span className="ib-metadata shrink-0 text-xs text-slate-500">{attachments.length ? `${attachments.length} attached` : <>None yet<span className="hidden sm:inline"> · add photos, diagrams or files</span></>}</span>
        <ChevronDown size={16} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 px-4 pb-4">
        <p className="mt-3 text-xs leading-5 text-slate-500">Files remain in this browser. Never attach passwords, tokens or private keys.</p>
        <AttachmentUploadForm
          key={`${linkedObjectType}-${linkedObjectId}`}
          workspace={workspace}
          data={data}
          linkedObjectType={linkedObjectType}
          linkedObjectId={linkedObjectId}
          attachmentCount={attachments.length}
          handlers={handlers}
        />
        <div className="mt-4 space-y-3">
          {attachments.map((attachment) => <AttachmentCard key={attachment.id} attachment={attachment} handlers={handlers} />)}
          {!attachments.length && <EmptyState text="No attachments yet." />}
        </div>
      </div>
    </details>
  )
}
