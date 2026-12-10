import { describe, expect, it } from 'vitest'
import {
  applyImportPlan,
  buildImportPreview,
  buildImportSummary,
  exportAllData,
  exportWorkspaceData,
  importBackupPayload,
} from './importExport'
import { createSeedData } from './repositorySeed'

describe('local import/export', () => {
  it('exports one workspace without including other customer data', () => {
    const data = createSeedData()
    const backup = exportWorkspaceData(data, 'ws-acme')

    expect(backup.meta.scope).toBe('workspace')
    expect(backup.meta.workspaceName).toBe('ACME Logistics')
    expect(backup.data.workspaces.map((workspace) => workspace.id)).toEqual(['ws-acme'])
    expect(backup.data.assets.every((asset) => asset.workspaceId === 'ws-acme')).toBe(true)
    expect(backup.data.vendors.every((vendor) => vendor.workspaceId === 'ws-acme')).toBe(true)
    expect(backup.data.licenses.every((license) => license.workspaceId === 'ws-acme')).toBe(true)
    expect(backup.data.contracts.every((contract) => contract.workspaceId === 'ws-acme')).toBe(true)
    expect(backup.data.networkObjects.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(backup.data.assets.some((asset) => asset.workspaceId === 'ws-nova')).toBe(false)
    expect(backup.data.vendors.some((vendor) => vendor.workspaceId === 'ws-nova')).toBe(false)
    expect(backup.data.networkObjects.some((item) => item.workspaceId === 'ws-nova')).toBe(false)
    expect(backup.meta.included).toBe('current workspace data only')
    expect(backup.meta.excluded).toBe('all other workspaces')
  })

  it('exports all workspaces as a local backup', () => {
    const data = createSeedData()
    const backup = exportAllData(data)

    expect(backup.meta.scope).toBe('all-workspaces')
    expect(backup.data.workspaces.length).toBeGreaterThan(1)
  })

  it('exports and imports capture notes with workspace-scoped links', () => {
    const data = createSeedData({
      captureNotes: [
        {
          id: 'cap-cross-link',
          workspaceId: 'ws-acme',
          rawText: 'LP-MAG-02 and a wrong Nova laptop link',
          captureType: 'raw_note',
          status: 'inbox',
          linkedObjectIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        },
      ],
    })

    const backup = exportWorkspaceData(data, 'ws-acme')
    expect(backup.data.captureNotes).toHaveLength(1)
    expect(backup.data.captureNotes[0].linkedObjectIds).toEqual(['ast-acme-lpmag02'])

    const imported = importBackupPayload(backup)
    expect(imported.captureNotes[0].linkedObjectIds).toEqual(['ast-acme-lpmag02'])
  })

  it('exports attachment metadata without embedding local blob data in JSON backups', () => {
    const data = createSeedData({
      attachments: [
        {
          id: 'att-acme-photo',
          workspaceId: 'ws-acme',
          linkedObjectType: 'asset',
          linkedObjectId: 'ast-acme-lpmag02',
          fileName: 'lp-mag-02-photo.jpg',
          fileType: 'image/jpeg',
          fileSize: 220_000,
          description: 'Shelf photo for support handover.',
          category: 'asset_photo',
          storageRef: 'attachment:att-acme-photo',
          blobDataUrl: 'data:image/jpeg;base64,ZmFrZQ==',
          createdAt: '2026-06-26T10:00:00.000Z',
          updatedAt: '2026-06-26T10:00:00.000Z',
        },
      ],
    })

    const backup = exportWorkspaceData(data, 'ws-acme')

    expect(backup.data.attachments).toHaveLength(1)
    expect(backup.data.attachments[0].fileName).toBe('lp-mag-02-photo.jpg')
    expect(backup.data.attachments[0].blobDataUrl).toBeUndefined()
  })

  it('rejects capture imports containing secret-like raw text', () => {
    const backup = exportWorkspaceData(createSeedData(), 'ws-acme')

    expect(() =>
      importBackupPayload({
        ...backup,
        data: {
          ...backup.data,
          captureNotes: [
            {
              ...backup.data.captureNotes[0],
              rawText: 'Need to store API token abc123 here',
            },
          ],
        },
      }),
    ).toThrow(/secret/i)
  })

  it('rejects imports containing forbidden secret fields or values', () => {
    const backup = exportWorkspaceData(createSeedData(), 'ws-acme')

    expect(() =>
      importBackupPayload({
        ...backup,
        data: {
          ...backup.data,
          assets: [
            {
              ...backup.data.assets[0],
              password: 'not-allowed',
            },
          ],
        },
      }),
    ).toThrow(/secret/i)

    expect(() =>
      importBackupPayload({
        ...backup,
        data: {
          ...backup.data,
          assets: [
            {
              ...backup.data.assets[0],
              notes: 'Contains API token abc123',
            },
          ],
        },
      }),
    ).toThrow(/secret/i)
  })

  it('builds an import confirmation summary before replacing local data', () => {
    const backup = exportWorkspaceData(createSeedData(), 'ws-acme')
    const summary = buildImportSummary(backup)

    expect(summary.replaceMode).toBe('replace-local-data')
    expect(summary.scope).toBe('workspace')
    expect(summary.workspacesCount).toBe(1)
    expect(summary.totalObjects).toBeGreaterThan(1)
    expect(summary.auditEventsCount).toBe(0)
    expect(summary.warnings).toContain('Import replaces the current local InfraBinder data.')
  })

  it('builds an import preview with counts, conflicts, duplicate warnings and no-secrets result', () => {
    const local = createSeedData()
    const backup = exportWorkspaceData(local, 'ws-acme')
    backup.data.workspaces[0] = { ...backup.data.workspaces[0], name: 'ACME Logistics Imported Copy' }
    backup.data.assets = [{
      ...backup.data.assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
      id: 'ast-imported-duplicate-tag',
      name: 'Imported duplicate label printer',
      assetTag: 'AST-ACME-1082',
    }]
    backup.data.services = [{
      ...backup.data.services.find((service) => service.id === 'srv-acme-print')!,
      id: 'svc-imported-printing-duplicate',
    }]
    backup.data.vendors = [{
      ...backup.data.vendors.find((vendor) => vendor.id === 'vendor-acme-zebra')!,
      id: 'ven-imported-zebra-duplicate',
    }]

    const preview = buildImportPreview(backup, local)

    expect(preview.dataVersion).toBe(2)
    expect(preview.counts.workspaces).toBe(1)
    expect(preview.counts.assets).toBeGreaterThan(0)
    expect(preview.collections.assets.incomingCount).toBe(1)
    expect(preview.collections.assets.duplicateCount).toBe(1)
    expect(preview.collections.assets.skippedCount).toBe(1)
    expect(preview.collections.auditEvents.incomingCount).toBe(0)
    expect(preview.noSecrets.status).toBe('passed')
    expect(preview.conflicts.some((conflict) => conflict.type === 'workspace-id')).toBe(true)
    expect(preview.conflicts.some((conflict) => conflict.type === 'duplicate-asset-tag')).toBe(true)
    expect(preview.conflicts.some((conflict) => conflict.type === 'duplicate-service-name')).toBe(true)
    expect(preview.conflicts.some((conflict) => conflict.type === 'duplicate-vendor-name')).toBe(true)
    expect(preview.warnings).toContain('Attachment JSON import is metadata-only; local file blobs are not restored from JSON.')
  })

  it('reports import preview collection stats for new, conflicting and warning states', () => {
    const local = createSeedData()
    const importedData = createSeedData()
    importedData.workspaces = [{
      ...local.workspaces.find((workspace) => workspace.id === 'ws-acme')!,
      id: 'ws-import-preview',
      name: 'Import Preview Workspace',
    }]
    importedData.assets = [
      {
        ...local.assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
        id: 'ast-import-preview-new',
        workspaceId: 'ws-import-preview',
        name: 'Preview new asset',
        assetTag: 'PREVIEW-NEW-001',
      },
      {
        ...local.assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
        id: 'ast-import-preview-duplicate',
        workspaceId: 'ws-import-preview',
        name: 'Preview duplicate tag',
        assetTag: 'AST-ACME-1082',
      },
    ]
    importedData.auditEvents = [{
      id: 'audit-import-preview',
      workspaceId: 'ws-import-preview',
      entityType: 'Workspace',
      entityId: 'ws-import-preview',
      action: 'export',
      timestamp: '2026-06-26T10:00:00.000Z',
      actor: 'local user',
      summary: 'Preview export generated',
    }]

    const preview = buildImportPreview(exportWorkspaceData(importedData, 'ws-import-preview'), local)

    expect(preview.collections.workspaces.newCount).toBe(1)
    expect(preview.collections.assets.incomingCount).toBe(2)
    expect(preview.collections.assets.newCount).toBe(1)
    expect(preview.collections.assets.duplicateCount).toBe(1)
    expect(preview.collections.assets.skippedCount).toBe(1)
    expect(preview.collections.auditEvents.incomingCount).toBe(1)
    expect(preview.collectionList.find((item) => item.collection === 'assets')?.label).toBe('Assets')
  })

  it('merges new workspace data while skipping conflicting local records by default', () => {
    const local = createSeedData()
    const importedData = createSeedData()
    importedData.workspaces = [{
      ...local.workspaces.find((workspace) => workspace.id === 'ws-acme')!,
      id: 'ws-imported',
      name: 'Imported Workspace',
    }]
    importedData.assets = [
      {
        ...local.assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
        id: 'ast-imported-new',
        workspaceId: 'ws-imported',
        name: 'Imported new asset',
        assetTag: 'IMPORTED-001',
        serviceIds: ['svc-imported-new', 'svc-acme-printing'],
      },
      {
        ...local.assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
        id: 'ast-conflicting-id',
        workspaceId: 'ws-imported',
        name: 'Imported duplicate tag',
        assetTag: 'AST-ACME-1082',
      },
    ]
    importedData.services = [{
      ...local.services.find((service) => service.id === 'svc-acme-printing')!,
      id: 'svc-imported-new',
      workspaceId: 'ws-imported',
      name: 'Imported Printing',
      assetIds: ['ast-imported-new', 'ast-acme-lpmag02'],
    }]
    const incoming = exportWorkspaceData(importedData, 'ws-imported')

    const result = applyImportPlan(local, incoming, { mode: 'merge-new' })

    expect(result.report.importedCount).toBeGreaterThan(0)
    expect(result.report.skippedCount).toBeGreaterThan(0)
    expect(result.report.conflictCount).toBeGreaterThan(0)
    expect(result.data.workspaces.some((workspace) => workspace.id === 'ws-imported')).toBe(true)
    expect(result.data.assets.some((asset) => asset.id === 'ast-imported-new')).toBe(true)
    expect(result.data.assets.some((asset) => asset.id === 'ast-conflicting-id')).toBe(false)
    expect(result.data.assets.find((asset) => asset.id === 'ast-imported-new')?.serviceIds).toEqual(['svc-imported-new'])
    expect(result.report.createdCount).toBe(result.report.importedCount)
    expect(result.report.updatedCount).toBe(0)
    expect(result.data.auditEvents[0].summary).toContain('Import merge completed')
  })

  it('can overwrite conflicting records when the explicit overwrite merge mode is selected', () => {
    const local = createSeedData()
    const backup = exportWorkspaceData(local, 'ws-acme')
    backup.data.assets = [{
      ...backup.data.assets.find((asset) => asset.id === 'ast-acme-lpmag02')!,
      name: 'Imported overwrite name',
      notes: 'Overwritten by import merge mode.',
    }]

    const result = applyImportPlan(local, backup, { mode: 'merge-overwrite' })

    expect(result.report.updatedCount).toBeGreaterThan(0)
    expect(result.report.skippedCount).toBe(0)
    expect(result.data.assets.find((asset) => asset.id === 'ast-acme-lpmag02')?.name).toBe('Imported overwrite name')
    expect(result.data.auditEvents[0].summary).toContain('Import merge overwrote conflicts')
  })

  it('can import a workspace backup as a new workspace copy', () => {
    const local = createSeedData()
    const backup = exportWorkspaceData(local, 'ws-acme')

    const result = applyImportPlan(local, backup, { mode: 'import-as-new-workspace', workspaceId: 'ws-acme' })

    const copiedWorkspace = result.data.workspaces.find((workspace) => workspace.id.startsWith('ws-acme-import-'))
    expect(copiedWorkspace?.name).toContain('Imported')
    expect(result.report.createdCount).toBeGreaterThan(0)
    expect(result.data.assets.some((asset) => asset.workspaceId === copiedWorkspace?.id && asset.id.startsWith('ast-acme-lpmag02-import-'))).toBe(true)
    expect(result.report.conflictCount).toBe(0)
  })

  it('merges attachment metadata without reintroducing JSON blob payloads', () => {
    const local = createSeedData()
    const importedData = createSeedData({
      workspaces: [{
        ...local.workspaces.find((workspace) => workspace.id === 'ws-acme')!,
        id: 'ws-attachments-import',
        name: 'Attachment Import Workspace',
      }],
      attachments: [{
        id: 'att-imported-metadata',
        workspaceId: 'ws-attachments-import',
        linkedObjectType: 'workspace',
        linkedObjectId: 'ws-attachments-import',
        fileName: 'handover-photo.txt',
        fileType: 'text/plain',
        fileSize: 4,
        description: 'Imported attachment metadata.',
        category: 'screenshot',
        storageRef: 'attachment:att-imported-metadata',
        blobDataUrl: 'data:text/plain;base64,ZmFrZQ==',
        createdAt: '2026-06-26T10:00:00.000Z',
        updatedAt: '2026-06-26T10:00:00.000Z',
      }],
    })
    const backup = exportWorkspaceData(importedData, 'ws-attachments-import')
    expect(backup.data.attachments[0].blobDataUrl).toBeUndefined()

    const result = applyImportPlan(local, backup, { mode: 'merge-new' })
    const importedAttachment = result.data.attachments.find((attachment) => attachment.id === 'att-imported-metadata')

    expect(importedAttachment?.storageRef).toBe('attachment:att-imported-metadata')
    expect(importedAttachment?.blobDataUrl).toBeUndefined()
    expect(exportAllData(result.data).data.attachments.some((attachment) => Boolean(attachment.blobDataUrl))).toBe(false)
  })

  it('keeps imported workspace copies isolated from Nova search results', async () => {
    const { advancedSearchWorkspace } = await import('./product')
    const local = createSeedData()
    const result = applyImportPlan(local, exportWorkspaceData(local, 'ws-acme'), { mode: 'import-as-new-workspace', workspaceId: 'ws-acme' })

    expect(advancedSearchWorkspace(result.data, 'ws-nova', 'LP-MAG-02')).toHaveLength(0)
    expect(advancedSearchWorkspace(result.data, result.data.workspaces.find((workspace) => workspace.name.includes('Imported'))!.id, 'LP-MAG-02').length).toBeGreaterThan(0)
  })

  it('can replace all local data or import a single workspace from an all-data backup', () => {
    const local = createSeedData()
    const allBackup = exportAllData(createSeedData())

    const replaced = applyImportPlan(local, allBackup, { mode: 'replace' })
    expect(replaced.report.mode).toBe('replace')
    expect(replaced.data.workspaces.length).toBe(allBackup.data.workspaces.length)

    const single = applyImportPlan(local, allBackup, { mode: 'single-workspace', workspaceId: 'ws-nova' })
    expect(single.report.mode).toBe('single-workspace')
    expect(single.data.workspaces.some((workspace) => workspace.id === 'ws-nova')).toBe(true)
    expect(single.data.workspaces.some((workspace) => workspace.id === 'ws-acme')).toBe(true)
    expect(single.report.affectedWorkspaces).toContain('Nova Accountancy')
  })
})
