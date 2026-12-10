import { describe, expect, it } from 'vitest'
import { initialTemplates } from '../data/mockData'
import { buildDocumentationPack } from './documentationPacks'
import {
  archiveSavedDocument,
  archiveSavedPackExport,
  createPackExportRecord,
  createSavedDocument,
  createDocumentVersion,
  buildDocumentRegenerationPreview,
  documentLifecycleSummary,
  documentVersionsForDocument,
  documentsForWorkspace,
  markDocumentApproved,
  markDocumentReviewed,
  packExportsForWorkspace,
  regenerateSavedDocument,
  revertDocumentToDraft,
} from './documents'
import { createSeedData } from './repositorySeed'
import { searchWorkspace, type DocumentOptions } from './workspace'
import { applyDocumentationPackTemplate, importTemplatesJson } from './templates'
import { exportWorkspaceData, importBackupPayload } from './importExport'

describe('documentation center', () => {
  const docOptions: DocumentOptions = {
    workspaceId: 'ws-acme',
    scope: 'asset',
    scopeId: 'ast-acme-lpmag02',
    documentType: 'asset fiche',
    detailLevel: 'standard',
    includeRelations: true,
    includeKnownIssues: true,
    includeProcedures: true,
    includeMissingInfo: true,
    includeSupportNotes: true,
    includeNetworkSummary: true,
  }

  it('creates saved document records with metadata and workspace scope', () => {
    const seed = createSeedData()
    const result = createSavedDocument(seed, docOptions, '# LP-MAG-02\nGenerated content', '2026-06-26T14:00:00.000Z')
    const saved = result.document

    expect(saved.workspaceId).toBe('ws-acme')
    expect(saved.documentType).toBe('asset fiche')
    expect(saved.scopeType).toBe('asset')
    expect(saved.scopeId).toBe('ast-acme-lpmag02')
    expect(saved.generatedAt).toBe('2026-06-26T14:00:00.000Z')
    expect(saved.relatedObjectIds).toContain('ast-acme-lpmag02')
    expect(result.data.documents).toContainEqual(saved)
    expect(result.data.documentVersions.find((version) => version.documentId === saved.id)?.versionNumber).toBe(1)
    expect(result.data.documentVersions.find((version) => version.documentId === saved.id)?.content).toBe('# LP-MAG-02\nGenerated content')
    expect(result.data.auditEvents.some((event) => event.summary.includes('Document Asset fiche saved'))).toBe(true)
  })

  it('creates a new immutable version when a saved document is updated', () => {
    const seed = createSeedData()
    const saved = createSavedDocument(seed, docOptions, '# LP-MAG-02\nVersion 1', '2026-06-26T14:00:00.000Z')
    const versioned = createDocumentVersion(saved.data, saved.document.id, '# LP-MAG-02\nVersion 2', 'Regenerated after asset edit', '2026-06-26T15:00:00.000Z')
    const versions = documentVersionsForDocument(versioned.data, saved.document.id)

    expect(versioned.document.content).toContain('Version 2')
    expect(versioned.document.updatedAt).toBe('2026-06-26T15:00:00.000Z')
    expect(versions.map((version) => version.versionNumber)).toEqual([2, 1])
    expect(versions[0].notes).toBe('Regenerated after asset edit')
    expect(versions[1].content).toContain('Version 1')
    expect(versioned.data.auditEvents.some((event) => event.summary.includes('version 2'))).toBe(true)
  })

  it('saving the same document scope again creates a new version instead of a duplicate document', () => {
    const seed = createSeedData()
    const first = createSavedDocument(seed, docOptions, '# LP-MAG-02\nVersion 1', '2026-06-26T14:00:00.000Z')
    const second = createSavedDocument(first.data, docOptions, '# LP-MAG-02\nVersion 2', '2026-06-26T14:00:00.000Z')
    const acmeDocuments = documentsForWorkspace(second.data, 'ws-acme').filter((document) => document.documentType === 'asset fiche' && document.scopeId === 'ast-acme-lpmag02')

    expect(second.document.id).toBe(first.document.id)
    expect(acmeDocuments).toHaveLength(1)
    expect(documentVersionsForDocument(second.data, first.document.id).map((version) => version.versionNumber)).toEqual([2, 1])
    expect(new Set(documentVersionsForDocument(second.data, first.document.id).map((version) => version.id)).size).toBe(2)
  })

  it('archives saved documents without leaking across workspaces', () => {
    const seed = createSeedData()
    const acme = createSavedDocument(seed, docOptions, '# ACME document', '2026-06-26T14:00:00.000Z')
    const nova = createSavedDocument(acme.data, { ...docOptions, workspaceId: 'ws-nova', scopeId: 'ast-nova-lap204' }, '# Nova document', '2026-06-26T14:05:00.000Z')
    const archived = archiveSavedDocument(nova.data, acme.document.id, '2026-06-26T14:10:00.000Z')

    expect(documentsForWorkspace(archived.data, 'ws-acme').map((document) => document.id)).not.toContain(acme.document.id)
    expect(documentsForWorkspace(archived.data, 'ws-acme').map((document) => document.id)).toContain('doc-acme-overview')
    expect(documentsForWorkspace(archived.data, 'ws-nova')).toHaveLength(1)
    expect(archived.document.archivedAt).toBe('2026-06-26T14:10:00.000Z')
    expect(documentVersionsForDocument(archived.data, acme.document.id, true)).toHaveLength(1)
  })

  it('creates pack export history records from generated packs', () => {
    const seed = createSeedData()
    const pack = buildDocumentationPack(seed, { workspaceId: 'ws-acme', packType: 'full-workspace' }, '2026-06-26T15:00:00.000Z')
    const result = createPackExportRecord(seed, pack, { workspaceId: 'ws-acme', packType: 'full-workspace' }, 'Workspace handover pack', 'tpl-pack-handover')

    expect(result.packExport.workspaceId).toBe('ws-acme')
    expect(result.packExport.packType).toBe('full-workspace')
    expect(result.packExport.fileNames).toContain('01_workspace_overview.md')
    expect(result.packExport.templateId).toBe('tpl-pack-handover')
    expect(packExportsForWorkspace(result.data, 'ws-acme')).toHaveLength(1)
    expect(result.data.auditEvents.some((event) => event.summary.includes('Pack Workspace handover pack saved'))).toBe(true)
  })

  it('archives pack export history records', () => {
    const seed = createSeedData()
    const pack = buildDocumentationPack(seed, { workspaceId: 'ws-acme', packType: 'missing-information' }, '2026-06-26T15:00:00.000Z')
    const saved = createPackExportRecord(seed, pack, { workspaceId: 'ws-acme', packType: 'missing-information' }, 'Missing information pack')
    const archived = archiveSavedPackExport(saved.data, saved.packExport.id, '2026-06-26T15:10:00.000Z')

    expect(packExportsForWorkspace(archived.data, 'ws-acme')).toHaveLength(0)
    expect(archived.packExport.archivedAt).toBe('2026-06-26T15:10:00.000Z')
  })

  it('applies documentation pack template include settings', () => {
    const template = initialTemplates.find((item) => item.id === 'tpl-pack-handover')!
    const applied = applyDocumentationPackTemplate(template, {
      includeAssets: false,
      includeServices: false,
      includeKnownIssues: false,
      includeAttachmentsMetadata: false,
      includeNetwork: false,
      includeVendorsLicensesContracts: false,
      includeMissingInfo: false,
      includeReviewLifecycle: false,
    })

    expect(applied.templateId).toBe('tpl-pack-handover')
    expect(applied.settings.includeAssets).toBe(true)
    expect(applied.settings.includeNetwork).toBe(true)
    expect(applied.warnings).toEqual([])
  })

  it('imports custom templates and rejects customer-data templates', () => {
    const seed = createSeedData()
    const custom = {
      ...initialTemplates.find((item) => item.id === 'tpl-pack-handover')!,
      id: 'tpl-custom-pack-import',
      name: 'Imported custom pack',
      isBuiltIn: false,
    }
    const result = importTemplatesJson(seed, {
      app: 'InfraBinder',
      scope: 'global-templates',
      templates: [
        custom,
        { ...custom, id: 'tpl-bad', name: 'ACME workspace starter', content: { workspaceId: 'ws-acme' } },
      ],
    }, '2026-06-26T16:00:00.000Z')

    expect(result.imported).toHaveLength(1)
    expect(result.rejected).toContain('tpl-bad')
    expect(result.data.templates.some((template) => template.id === 'tpl-custom-pack-import')).toBe(true)
  })

  it('searches saved documents within the active workspace only', () => {
    const seed = createSeedData()
    const acme = createSavedDocument(seed, docOptions, '# LP-MAG-02 generated asset fiche', '2026-06-26T14:00:00.000Z')
    const nova = createSavedDocument(acme.data, { ...docOptions, workspaceId: 'ws-nova', scopeId: 'ast-nova-lap204' }, '# Nova saved fiche', '2026-06-26T14:05:00.000Z')

    expect(searchWorkspace(nova.data, 'ws-acme', 'generated asset fiche').some((result) => result.type === 'Document')).toBe(true)
    expect(searchWorkspace(nova.data, 'ws-nova', 'generated asset fiche')).toHaveLength(0)
  })

  it('exports and imports workspace-scoped document versions', () => {
    const seed = createSeedData()
    const acme = createSavedDocument(seed, docOptions, '# ACME version', '2026-06-26T14:00:00.000Z')
    const nova = createSavedDocument(acme.data, { ...docOptions, workspaceId: 'ws-nova', scopeId: 'ast-nova-lap204' }, '# Nova version', '2026-06-26T14:05:00.000Z')
    const backup = exportWorkspaceData(nova.data, 'ws-acme')
    const imported = importBackupPayload(backup)

    expect(backup.data.documentVersions.every((version) => version.workspaceId === 'ws-acme')).toBe(true)
    expect(imported.documentVersions.some((version) => version.content.includes('ACME version'))).toBe(true)
    expect(imported.documentVersions.some((version) => version.content.includes('Nova version'))).toBe(false)
  })

  it('builds a regeneration preview from current source data before saving a new version', () => {
    const seed = createSeedData()
    const saved = createSavedDocument(seed, docOptions, '# Old asset fiche\nIP address | 192.168.40.22', '2026-06-26T14:00:00.000Z')
    const changed = {
      ...saved.data,
      assets: saved.data.assets.map((asset) => asset.id === 'ast-acme-lpmag02'
        ? { ...asset, ipAddress: '192.168.40.99', updatedAt: '2026-06-26T15:30:00.000Z' }
        : asset),
    }
    const preview = buildDocumentRegenerationPreview(changed, saved.document.id)

    expect(preview.document.id).toBe(saved.document.id)
    expect(preview.content).toContain('192.168.40.99')
    expect(preview.summary.oldLength).toBe(saved.document.content.length)
    expect(preview.summary.newLength).toBe(preview.content.length)
    expect(preview.summary.sourceUpdatedAt).toBe('2026-06-26T15:30:00.000Z')
    expect(preview.summary.changedHeadings).toContain('Asset: LP-MAG-02')
  })

  it('saves regenerated content as the next document version', () => {
    const seed = createSeedData()
    const saved = createSavedDocument(seed, docOptions, '# Old asset fiche', '2026-06-26T14:00:00.000Z')
    const changed = {
      ...saved.data,
      assets: saved.data.assets.map((asset) => asset.id === 'ast-acme-lpmag02'
        ? { ...asset, ipAddress: '192.168.40.99', updatedAt: '2026-06-26T15:30:00.000Z' }
        : asset),
    }
    const result = regenerateSavedDocument(changed, saved.document.id, '2026-06-26T16:00:00.000Z')
    const versions = documentVersionsForDocument(result.data, saved.document.id)

    expect(result.document.content).toContain('192.168.40.99')
    expect(versions.map((version) => version.versionNumber)).toEqual([2, 1])
    expect(versions[0].notes).toContain('Regenerated from current source data')
    expect(result.data.auditEvents.some((event) => event.summary.includes('regenerated as version 2'))).toBe(true)
  })

  it('tracks document review and approval status with audit events', () => {
    const seed = createSeedData()
    const saved = createSavedDocument(seed, docOptions, '# LP-MAG-02', '2026-06-26T14:00:00.000Z')
    const reviewed = markDocumentReviewed(saved.data, saved.document.id, '2026-06-26T15:00:00.000Z')
    const approved = markDocumentApproved(reviewed.data, saved.document.id, '2026-06-26T16:00:00.000Z')
    const draft = revertDocumentToDraft(approved.data, saved.document.id, '2026-06-26T17:00:00.000Z')

    expect(reviewed.document.status).toBe('reviewed')
    expect(reviewed.document.reviewedAt).toBe('2026-06-26T15:00:00.000Z')
    expect(approved.document.status).toBe('approved')
    expect(approved.document.approvedAt).toBe('2026-06-26T16:00:00.000Z')
    expect(draft.document.status).toBe('draft')
    expect(draft.document.approvedAt).toBeUndefined()
    expect(draft.data.auditEvents.some((event) => event.summary.includes('reverted to draft'))).toBe(true)
  })

  it('summarizes stale documents when source data changed after generation', () => {
    const seed = createSeedData()
    const saved = createSavedDocument(seed, docOptions, '# LP-MAG-02', '2026-06-26T14:00:00.000Z')
    const changed = {
      ...saved.data,
      assets: saved.data.assets.map((asset) => asset.id === 'ast-acme-lpmag02'
        ? { ...asset, updatedAt: '2026-06-26T15:30:00.000Z' }
        : asset),
    }
    const summary = documentLifecycleSummary(changed, 'ws-acme')

    expect(summary.stale.map((document) => document.id)).toContain(saved.document.id)
    expect(summary.generated.map((document) => document.id)).toContain(saved.document.id)
    expect(summary.reviewed).toHaveLength(0)
    expect(summary.approved).toHaveLength(0)
  })
})
