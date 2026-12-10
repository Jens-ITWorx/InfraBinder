import { deleteAttachmentBlob, listAttachmentBlobRecords, type AttachmentBlobRecord } from '../../lib/attachmentBlobStore'
import type { AttachmentStorageReport } from '../../lib/attachmentStorage'

export function buildSettingsAttachmentActions({
  attachmentStorage,
  setAttachmentBlobRecords,
  setAttachmentCleanupOpen,
  showStatus,
}: {
  attachmentStorage: AttachmentStorageReport
  setAttachmentBlobRecords: (records: AttachmentBlobRecord[]) => void
  setAttachmentCleanupOpen: (open: boolean) => void
  showStatus: (message: string) => void
}) {
  const refreshAttachmentStorage = () => {
    void listAttachmentBlobRecords().then((records) => {
      setAttachmentBlobRecords(records)
      showStatus('Attachment storage refreshed')
    }).catch(() => showStatus('Attachment blob store is not available in this browser'))
  }

  const cleanupOrphanedAttachmentBlobs = () => {
    Promise.all(attachmentStorage.orphanedBlobIds.map((id) => deleteAttachmentBlob(id)))
      .then(() => listAttachmentBlobRecords())
      .then((records) => {
        setAttachmentBlobRecords(records)
        setAttachmentCleanupOpen(false)
        showStatus('Orphaned attachment blob records cleaned up')
      })
      .catch(() => showStatus('Attachment cleanup failed'))
  }

  return {
    refreshAttachmentStorage,
    cleanupOrphanedAttachmentBlobs,
  }
}
