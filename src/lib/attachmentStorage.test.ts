import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { buildAttachmentStorageReport } from './attachmentStorage'

describe('attachment storage report', () => {
  it('summarizes attachment metadata, blob records and cleanup candidates', () => {
    const data = createSeedData({
      attachments: [
        {
          id: 'att-with-blob',
          workspaceId: 'ws-acme',
          linkedObjectType: 'asset',
          linkedObjectId: 'ast-acme-lpmag02',
          fileName: 'printer-photo.png',
          fileType: 'image/png',
          fileSize: 2000,
          description: 'Printer evidence',
          category: 'asset_photo',
          storageRef: 'attachment:att-with-blob',
          createdAt: '2026-06-27T00:00:00.000Z',
          updatedAt: '2026-06-27T00:00:00.000Z',
        },
        {
          id: 'att-missing-blob',
          workspaceId: 'ws-acme',
          linkedObjectType: 'asset',
          linkedObjectId: 'ast-acme-lpmag02',
          fileName: 'missing.txt',
          fileType: 'text/plain',
          fileSize: 100,
          description: 'Missing blob ref',
          category: 'other',
          storageRef: '',
          createdAt: '2026-06-27T00:00:00.000Z',
          updatedAt: '2026-06-27T00:00:00.000Z',
        },
      ],
    })

    const report = buildAttachmentStorageReport(data, [
      {
        attachmentId: 'att-with-blob',
        storageRef: 'attachment:att-with-blob',
        fileName: 'printer-photo.png',
        fileType: 'image/png',
        fileSize: 2000,
        dataUrl: 'data:image/png;base64,ZmFrZQ==',
        updatedAt: '2026-06-27T00:00:00.000Z',
      },
      {
        attachmentId: 'att-orphaned',
        storageRef: 'attachment:att-orphaned',
        fileName: 'orphan.bin',
        fileType: 'application/octet-stream',
        fileSize: 50,
        dataUrl: 'data:application/octet-stream;base64,ZmFrZQ==',
        updatedAt: '2026-06-27T00:00:00.000Z',
      },
    ])

    expect(report.metadataCount).toBe(2)
    expect(report.blobRecordCount).toBe(2)
    expect(report.missingBlobAttachmentIds).toEqual(['att-missing-blob'])
    expect(report.orphanedBlobIds).toEqual(['att-orphaned'])
    expect(report.workspaceSizes[0].workspaceName).toBe('ACME Logistics')
    expect(report.largestFiles[0].fileName).toBe('printer-photo.png')
  })
})
