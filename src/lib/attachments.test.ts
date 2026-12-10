import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  archiveAttachment,
  attachmentEvidenceState,
  filterAttachmentsForObject,
  validateAttachmentDraft,
} from './attachments'
import type { Attachment } from '../types'

const baseAttachment: Attachment = {
  id: 'att-acme-lpmag-photo',
  workspaceId: 'ws-acme',
  linkedObjectType: 'asset',
  linkedObjectId: 'ast-acme-lpmag02',
  fileName: 'lp-mag-02-photo.jpg',
  fileType: 'image/jpeg',
  fileSize: 240_000,
  description: 'Photo of the label printer and shelf location.',
  category: 'asset_photo',
  storageRef: 'attachment:att-acme-lpmag-photo',
  blobDataUrl: 'data:image/jpeg;base64,ZmFrZQ==',
  createdAt: '2026-06-26T10:00:00.000Z',
  updatedAt: '2026-06-26T10:00:00.000Z',
}

describe('attachment helpers', () => {
  it('validates workspace-scoped object links', () => {
    const data = createSeedData()

    const valid = validateAttachmentDraft(baseAttachment, data, 'ws-acme')
    const crossWorkspace = validateAttachmentDraft({
      ...baseAttachment,
      linkedObjectId: 'ast-nova-lap204',
    }, data, 'ws-acme')

    expect(valid.errors).toEqual([])
    expect(crossWorkspace.errors).toContain('Linked object must exist inside the active workspace.')
  })

  it('warns for large files and executable evidence', () => {
    const data = createSeedData()

    const result = validateAttachmentDraft({
      ...baseAttachment,
      fileName: 'router-export.ps1',
      fileType: 'text/plain',
      fileSize: 8_000_000,
      category: 'config_export',
    }, data, 'ws-acme')

    expect(result.errors).toEqual([])
    expect(result.warnings.some((warning) => warning.includes('large'))).toBe(true)
    expect(result.warnings.some((warning) => warning.includes('Executable'))).toBe(true)
  })

  it('filters active object attachments by workspace and linked object', () => {
    const archived = { ...baseAttachment, id: 'att-archived', archivedAt: '2026-06-26T11:00:00.000Z' }
    const nova = { ...baseAttachment, id: 'att-nova', workspaceId: 'ws-nova', linkedObjectId: 'ast-nova-lap204' }
    const data = createSeedData({ attachments: [baseAttachment, archived, nova] })

    expect(filterAttachmentsForObject(data, 'ws-acme', 'asset', 'ast-acme-lpmag02')).toEqual([baseAttachment])
    expect(filterAttachmentsForObject(data, 'ws-nova', 'asset', 'ast-acme-lpmag02')).toEqual([])
  })

  it('archives attachments without removing their local metadata', () => {
    const archived = archiveAttachment(baseAttachment, '2026-06-26T12:00:00.000Z')

    expect(archived.archivedAt).toBe('2026-06-26T12:00:00.000Z')
    expect(archived.updatedAt).toBe('2026-06-26T12:00:00.000Z')
    expect(archived.fileName).toBe(baseAttachment.fileName)
  })

  it('describes image preview and missing local blob state for evidence cards', () => {
    const missingBlob = {
      ...baseAttachment,
      id: 'att-missing-local-blob',
      storageRef: '',
      blobDataUrl: undefined,
    }
    const manual = {
      ...baseAttachment,
      id: 'att-manual-pdf',
      fileName: 'manual.pdf',
      fileType: 'application/pdf',
      storageRef: 'attachment:att-manual-pdf',
      blobDataUrl: undefined,
    }

    expect(attachmentEvidenceState(baseAttachment)).toMatchObject({
      isImage: true,
      hasLocalBlobReference: true,
      blobWarning: undefined,
    })
    expect(attachmentEvidenceState(missingBlob)).toMatchObject({
      isImage: true,
      hasLocalBlobReference: false,
      blobWarning: 'Attachment file data is not available in this browser; metadata remains available.',
    })
    expect(attachmentEvidenceState(manual).isImage).toBe(false)
  })
})
