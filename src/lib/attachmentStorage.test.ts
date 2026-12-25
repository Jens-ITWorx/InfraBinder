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

  const attachment = (id: string) => ({
    id, workspaceId: 'ws-acme', linkedObjectType: 'asset' as const, linkedObjectId: 'ast-acme-lpmag02', fileName: `${id}.png`, fileType: 'image/png', fileSize: 10,
    description: '', category: 'other' as const, storageRef: `attachment:${id}`, createdAt: '2026-06-27T00:00:00.000Z', updatedAt: '2026-06-27T00:00:00.000Z',
  })
  const file = (id: string) => ({ attachmentId: id, storageRef: `attachment:${id}`, fileName: `${id}.png`, fileType: 'image/png', fileSize: 10, dataUrl: 'data:image/png;base64,ZmFrZQ==', updatedAt: '2026-06-27T00:00:00.000Z' })

  it('does not offer files for cleanup that a rollback snapshot still needs', () => {
    const before = createSeedData({ attachments: [attachment('att-in-snapshot')] })
    const report = buildAttachmentStorageReport(createSeedData({ attachments: [] }), [file('att-in-snapshot'), file('att-gone')], [before])
    expect(report.orphanedBlobIds).toEqual(['att-gone'])
  })

  it('reports an attachment whose file is not in this browser', () => {
    const data = createSeedData({ attachments: [attachment('att-here'), attachment('att-elsewhere')] })
    expect(buildAttachmentStorageReport(data, [file('att-here')]).missingBlobAttachmentIds).toEqual(['att-elsewhere'])
    expect(buildAttachmentStorageReport(data, null).missingBlobAttachmentIds).toEqual([])
  })

  it('does not offer files of a hidden Homelab workspace for removal', () => {
    const file = (attachmentId: string) => ({ attachmentId, storageRef: '', fileName: '', fileType: '', fileSize: 1, dataUrl: '', updatedAt: '' })
    const report = buildAttachmentStorageReport(createSeedData({ attachments: [] }), [file('att-ws-homelab-1766580000000'), file('att-ws-acme-1')])
    expect(report.orphanedBlobIds).toEqual(['att-ws-acme-1'])
  })
})
