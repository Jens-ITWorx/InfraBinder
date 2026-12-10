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
import { Badge } from '../panels/StatusBadge'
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
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 marker:content-none">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-indigo-50 text-indigo-700"><Paperclip size={17} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-950">Attachments</span>
          <span className="mt-0.5 block text-xs text-slate-500">{attachments.length ? `${attachments.length} attached` : 'Add photos, diagrams or supporting files'}</span>
        </span>
        {attachments.length > 0 && <Badge tone="blue">{attachments.length}</Badge>}
        <ChevronDown size={16} className="text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 px-4 pb-4">
        <p className="mt-3 text-xs leading-5 text-slate-500">Files remain in this browser. Never attach passwords, tokens or private keys.</p>
        <AttachmentUploadForm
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
