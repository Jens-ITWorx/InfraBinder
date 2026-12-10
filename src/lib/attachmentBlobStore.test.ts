import { describe, expect, it } from 'vitest'
import type { Attachment } from '../types'
import {
  attachmentHasBlobReference,
  attachmentHasInlineBlob,
  attachmentStorageRef,
  buildAttachmentBlobRecord,
  dataUrlToBytes,
  prepareInlineAttachmentBlobMigration,
  stripInlineAttachmentBlob,
} from './attachmentBlobStore'

const attachment: Attachment = {
  id: 'att-test',
  workspaceId: 'ws-acme',
  linkedObjectType: 'asset',
  linkedObjectId: 'ast-acme-lpmag02',
  fileName: 'evidence.txt',
  fileType: 'text/plain',
  fileSize: 4,
  description: 'Small support evidence file.',
  category: 'screenshot',
  storageRef: 'attachment:att-test',
  blobDataUrl: 'data:text/plain;base64,ZmFrZQ==',
  createdAt: '2026-06-26T10:00:00.000Z',
  updatedAt: '2026-06-26T10:00:00.000Z',
}

describe('attachment blob store helpers', () => {
  it('keeps metadata export separate from inline blob payloads', () => {
    const metadata = stripInlineAttachmentBlob(attachment)

    expect(metadata.blobDataUrl).toBeUndefined()
    expect(metadata.storageRef).toBe('attachment:att-test')
    expect(attachmentHasInlineBlob(attachment)).toBe(true)
    expect(attachmentHasBlobReference(metadata)).toBe(true)
  })

  it('builds blob records and decodes data URLs for ZIP export fallback', () => {
    const record = buildAttachmentBlobRecord(attachment, attachment.blobDataUrl!, '2026-06-27T10:00:00.000Z')
    const bytes = dataUrlToBytes(record.dataUrl)

    expect(record.storageRef).toBe(attachmentStorageRef('att-test'))
    expect(record.fileName).toBe('evidence.txt')
    expect(bytes).toEqual(new Uint8Array([102, 97, 107, 101]))
  })

  it('migrates legacy inline blobs to separate records without losing metadata', async () => {
    const migrated = prepareInlineAttachmentBlobMigration([attachment])

    expect(migrated.migratedIds).toEqual(['att-test'])
    expect(migrated.records).toHaveLength(1)
    expect(migrated.attachments[0].blobDataUrl).toBeUndefined()
    expect(migrated.attachments[0].storageRef).toBe('attachment:att-test')
  })
})
