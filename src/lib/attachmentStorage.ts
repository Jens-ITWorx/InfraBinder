import type { LocalFirstData } from '../types/dataContracts'
import type { AttachmentBlobRecord } from './attachmentBlobStore'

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

export function buildAttachmentStorageReport(data: LocalFirstData, records: AttachmentBlobRecord[] = []): AttachmentStorageReport {
  const activeAttachments = data.attachments.filter((attachment) => !attachment.archivedAt)
  const attachmentIds = new Set(data.attachments.map((attachment) => attachment.id))
  const metadataSize = activeAttachments.reduce((total, attachment) => total + attachment.fileSize, 0)
  const blobSize = records.reduce((total, record) => total + record.fileSize, 0)

  return {
    metadataCount: activeAttachments.length,
    blobRecordCount: records.length,
    metadataSize,
    blobSize,
    totalSize: metadataSize + blobSize,
    missingBlobAttachmentIds: activeAttachments
      .filter((attachment) => !attachment.storageRef && !attachment.blobDataUrl)
      .map((attachment) => attachment.id),
    orphanedBlobIds: records
      .filter((record) => !attachmentIds.has(record.attachmentId))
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
