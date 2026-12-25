import type { Attachment, Workspace } from '../../types'
import {
  archiveAttachment as markAttachmentArchived,
  validateAttachmentDraft,
} from '../../lib/attachments'
import {
  loadAttachmentBlobDataUrl,
  saveAttachmentFileBlob,
} from '../../lib/attachmentBlobStore'
import { newRecordId } from '../../lib/recordIds'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { LocalFirstData } from '../../types/dataContracts'
import type {
  AttachmentHandlers,
  AttachmentInput,
} from '../../types/viewContracts'

type AttachmentActionOptions = {
  state: LocalFirstData
  activeWorkspace: Workspace
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  requestConfirm: (config: {
    title: string
    message: string
    confirmLabel: string
    cancelLabel: string
    destructive: boolean
    cancelStatus: string
    onConfirm: () => void
  }) => void
  setTransientStatus: (status: string, timeout?: number) => void
}

export function buildAttachmentHandlers({
  state,
  activeWorkspace,
  persistWithAudit,
  requestConfirm,
  setTransientStatus,
}: AttachmentActionOptions): AttachmentHandlers {
  const createAttachment = (input: AttachmentInput) => {
    const now = new Date().toISOString()
    const id = newRecordId('att', activeWorkspace.id)
    saveAttachmentFileBlob(id, input.file).then((record) => {
      const draft: Attachment = {
        id,
        workspaceId: activeWorkspace.id,
        linkedObjectType: input.linkedObjectType,
        linkedObjectId: input.linkedObjectId,
        fileName: input.file.name,
        fileType: input.file.type || 'application/octet-stream',
        fileSize: input.file.size,
        description: input.description.trim(),
        category: input.category,
        storageRef: record.storageRef,
        createdAt: now,
        updatedAt: now,
      }
      const validation = validateAttachmentDraft(draft, state, activeWorkspace.id)
      if (validation.errors.length) {
        setTransientStatus(validation.errors[0], 2600)
        return
      }
      persistWithAudit({ ...state, attachments: [draft, ...state.attachments] }, {
        workspaceId: draft.workspaceId,
        entityType: 'Attachment',
        entityId: draft.id,
        action: 'create',
        summary: `Attachment ${draft.fileName} added`,
      }, validation.warnings[0] ?? 'Attachment stored locally')
    }).catch(() => {
      setTransientStatus('Attachment could not be read locally', 2200)
    })
  }

  const updateAttachment = (attachment: Attachment, patch: Pick<Attachment, 'description' | 'category'>) => {
    const nextAttachment = {
      ...attachment,
      ...patch,
      description: patch.description.trim(),
      updatedAt: new Date().toISOString(),
    }
    const validation = validateAttachmentDraft(nextAttachment, state, attachment.workspaceId)
    if (validation.errors.length) {
      setTransientStatus(validation.errors[0], 2600)
      return
    }
    persistWithAudit({ ...state, attachments: state.attachments.map((item) => item.id === attachment.id ? nextAttachment : item) }, {
      workspaceId: attachment.workspaceId,
      entityType: 'Attachment',
      entityId: attachment.id,
      action: 'update',
      summary: `Attachment ${attachment.fileName} metadata updated`,
    }, 'Attachment metadata saved')
  }

  const archiveAttachment = (attachment: Attachment) => {
    requestConfirm({
      title: 'Archive attachment?',
      message: `${attachment.fileName} will be hidden from object evidence lists but remains in local browser data for history.`,
      confirmLabel: 'Archive attachment',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Attachment archive cancelled',
      onConfirm: () => {
        const archived = markAttachmentArchived(attachment)
        persistWithAudit({ ...state, attachments: state.attachments.map((item) => item.id === attachment.id ? archived : item) }, {
          workspaceId: attachment.workspaceId,
          entityType: 'Attachment',
          entityId: attachment.id,
          action: 'archive',
          summary: `Attachment ${attachment.fileName} archived`,
        }, 'Attachment archived locally')
      },
    })
  }

  const openAttachment = (attachment: Attachment) => {
    loadAttachmentBlobDataUrl(attachment).then((dataUrl) => {
      if (!dataUrl) {
        setTransientStatus('Attachment file data is not available in this browser; metadata remains available', 2600)
        return
      }
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = attachment.fileName
      link.target = '_blank'
      link.rel = 'noreferrer'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTransientStatus('Attachment opened/download started', 1800)
    }).catch(() => setTransientStatus('Attachment file data is not available in this browser; metadata remains available', 2600))
  }

  return {
    onCreateAttachment: createAttachment,
    onUpdateAttachment: updateAttachment,
    onArchiveAttachment: archiveAttachment,
    onOpenAttachment: openAttachment,
  }
}
