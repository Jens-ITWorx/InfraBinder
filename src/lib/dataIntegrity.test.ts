import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  buildDataIntegrityReportMarkdown,
  scanDataIntegrity,
} from './dataIntegrity'

describe('data integrity report', () => {
  it('reports broken and cross-workspace asset relations', () => {
    const data = createSeedData()
    const broken = {
      ...data,
      assets: [{
        ...data.assets[0],
        serviceIds: ['missing-service', data.services.find((service) => service.workspaceId !== data.assets[0].workspaceId)?.id ?? 'srv-other'],
      }],
    }

    const result = scanDataIntegrity(broken)

    expect(result.items.some((item) => item.code === 'broken_relation')).toBe(true)
    expect(result.items.some((item) => item.code === 'cross_workspace_relation')).toBe(true)
  })

  it('reports duplicate ids and duplicate workspace names', () => {
    const data = createSeedData()
    const duplicate = {
      ...data,
      workspaces: [
        ...data.workspaces,
        { ...data.workspaces[0], id: 'ws-duplicate-id' },
        { ...data.workspaces[0] },
      ],
    }

    const result = scanDataIntegrity(duplicate)

    expect(result.items.some((item) => item.code === 'duplicate_id')).toBe(true)
    expect(result.items.some((item) => item.code === 'duplicate_workspace_name')).toBe(true)
  })

  it('reports orphaned attachments and missing blobs', () => {
    const data = createSeedData()
    const result = scanDataIntegrity({
      ...data,
      attachments: [{
        id: 'att-orphan',
        workspaceId: 'ws-acme',
        linkedObjectType: 'asset',
        linkedObjectId: 'asset-missing',
        fileName: 'photo.png',
        fileType: 'image/png',
        fileSize: 12_000,
        description: 'Missing blob',
        category: 'asset_photo',
        storageRef: '',
        createdAt: '2026-06-27T00:00:00.000Z',
        updatedAt: '2026-06-27T00:00:00.000Z',
      }],
    })

    expect(result.items.some((item) => item.code === 'orphaned_attachment')).toBe(true)
    expect(result.items.some((item) => item.code === 'attachment_missing_blob')).toBe(true)
  })

  it('accepts attachment metadata that points to the v2 blob store', () => {
    const data = createSeedData()
    const result = scanDataIntegrity({
      ...data,
      attachments: [{
        id: 'att-stored',
        workspaceId: 'ws-acme',
        linkedObjectType: 'asset',
        linkedObjectId: 'ast-acme-lpmag02',
        fileName: 'photo.png',
        fileType: 'image/png',
        fileSize: 12_000,
        description: 'Stored in attachment blob store',
        category: 'asset_photo',
        storageRef: 'attachment:att-stored',
        createdAt: '2026-06-27T00:00:00.000Z',
        updatedAt: '2026-06-27T00:00:00.000Z',
      }],
    })

    expect(result.items.some((item) => item.code === 'attachment_missing_blob')).toBe(false)
  })

  it('reports templates that appear to contain customer data and documents with missing source objects', () => {
    const data = createSeedData()
    const result = scanDataIntegrity({
      ...data,
      templates: [{
        ...data.templates[0],
        id: 'template-customer-data',
        name: 'ACME Logistics onboarding',
        description: 'Customer-specific template',
      }],
      documents: [{
        ...data.documents[0],
        id: 'doc-missing-source',
        relatedObjectIds: ['asset-missing'],
      }],
    })

    expect(result.items.some((item) => item.code === 'template_customer_data')).toBe(true)
    expect(result.items.some((item) => item.code === 'document_missing_source')).toBe(true)
  })

  it('builds a markdown integrity report', () => {
    const result = scanDataIntegrity(createSeedData())
    const report = buildDataIntegrityReportMarkdown(result, '2026-06-27T00:00:00.000Z')

    expect(report).toContain('# InfraBinder Data Integrity Report')
    expect(report).toContain('Generated at: 2026-06-27T00:00:00.000Z')
    expect(report).toContain('No automatic fixes were applied.')
  })
})
