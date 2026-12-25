import type { LocalFirstData } from '../types/dataContracts'
import type { AttachmentBlobRecord } from './attachmentBlobStore'
import { HOMELAB_WORKSPACE_ID, isFileOfWorkspace } from './restrictedWorkspaceId'

export interface AttachmentStorageReport {
  metadataCount: number
  blobRecordCount: number
  metadataSize: number
  blobSize: number
  totalSize: number
  missingBlobAttachmentIds: string[]
  orphanedBlobIds: string[]
  largestFiles: { id: string; fileName: string; workspaceName: string; size: number }[]
  workspaceSizes: { workspaceId: string; workspaceName: string; metadataCount: number; size: number }[]
}

/**
 * `stored` is null while the browser has not answered yet; nothing can be called
 * missing then. A file that a rollback snapshot refers to is still in use, and
 * so are the files of a Homelab workspace that is hidden while offline.
 */
export function buildAttachmentStorageReport(data: LocalFirstData, stored: AttachmentBlobRecord[] | null, snapshots: LocalFirstData[] = []): AttachmentStorageReport {
  const records = stored ?? []
  const storedIds = new Set(records.map((record) => record.attachmentId))
  const activeAttachments = data.attachments.filter((attachment) => !attachment.archivedAt)
  const attachmentIds = new Set([data, ...snapshots].flatMap((source) => source.attachments ?? []).map((attachment) => attachment.id))
  const homelabShown = data.workspaces.some((workspace) => workspace.id === HOMELAB_WORKSPACE_ID)
  const metadataSize = activeAttachments.reduce((total, attachment) => total + attachment.fileSize, 0)
  const blobSize = records.reduce((total, record) => total + record.fileSize, 0)

  return {
    metadataCount: activeAttachments.length,
    blobRecordCount: records.length,
    metadataSize,
    blobSize,
    totalSize: metadataSize + blobSize,
    missingBlobAttachmentIds: activeAttachments
      .filter((attachment) => !attachment.blobDataUrl && (!attachment.storageRef || (stored && !storedIds.has(attachment.id))))
      .map((attachment) => attachment.id),
    orphanedBlobIds: records
      .filter((record) => !attachmentIds.has(record.attachmentId) && (homelabShown || !isFileOfWorkspace(record.attachmentId, HOMELAB_WORKSPACE_ID)))
      .map((record) => record.attachmentId),
    largestFiles: activeAttachments
      .map((attachment) => ({
        id: attachment.id,
        fileName: attachment.fileName,
        workspaceName: data.workspaces.find((workspace) => workspace.id === attachment.workspaceId)?.name ?? attachment.workspaceId,
        size: attachment.fileSize,
      }))
      .sort((left, right) => right.size - left.size)
      .slice(0, 5),
    workspaceSizes: data.workspaces
      .map((workspace) => {
        const attachments = activeAttachments.filter((attachment) => attachment.workspaceId === workspace.id)
        return {
          workspaceId: workspace.id,
          workspaceName: workspace.name,
          metadataCount: attachments.length,
          size: attachments.reduce((total, attachment) => total + attachment.fileSize, 0),
        }
      })
      .filter((item) => item.metadataCount > 0 || item.size > 0),
  }
}
