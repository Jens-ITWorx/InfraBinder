import { describe, expect, it } from 'vitest'
import type { Template } from '../types'
import { archiveSavedDocument, buildDocumentRegenerationPreview, createSavedDocument, documentLifecycleSummary, documentVersionsForDocument, markDocumentApproved, regenerateSavedDocument, type SavedDocumentOptions } from './documents'
import { createSeedData } from './repositorySeed'
import { buildDocumentMarkdown } from './workspaceMarkdown'

const saved = '2027-01-01T08:00:00.000Z'
const later = '2027-01-02T08:00:00.000Z'
const latest = '2027-01-03T08:00:00.000Z'

const fiche: SavedDocumentOptions = {
  workspaceId: 'ws-acme', scope: 'asset', scopeId: 'ast-acme-lpmag02', documentType: 'asset fiche', detailLevel: 'compact',
  includeRelations: false, includeKnownIssues: false, includeProcedures: true, includeMissingInfo: false, includeSupportNotes: true, includeNetworkSummary: false,
}
const handover: SavedDocumentOptions = { ...fiche, scope: 'full workspace', scopeId: undefined, documentType: 'workspace handover', detailLevel: 'standard' }
const touch = (data: ReturnType<typeof createSeedData>, collection: 'assets' | 'users' | 'networkObjects' | 'services' | 'locations', id: string, updatedAt = later) =>
  ({ ...data, [collection]: data[collection].map((item) => item.id === id ? { ...item, updatedAt } : item) })

describe('document regeneration', () => {
  it('drops the approval of the old content and keeps it in the version history', () => {
    const first = createSavedDocument(createSeedData(), fiche, '# Old', saved)
    const approved = markDocumentApproved(first.data, first.document.id, later)
    const result = regenerateSavedDocument(approved.data, first.document.id, latest)
    expect(result.document.status).toBe('generated')
    expect(result.document.approvedAt).toBeUndefined()
    expect(result.document.reviewedAt).toBeUndefined()
    const [current, previous] = documentVersionsForDocument(result.data, first.document.id)
    expect(previous.notes).toContain(`Approved ${later}`)
    expect(current.notes).not.toContain('Approved')
    expect(documentLifecycleSummary(result.data, 'ws-acme').needsReview.map((item) => item.id)).toContain(first.document.id)
  })

  it('resets the approval as well when the generator saves the same document again', () => {
    const first = createSavedDocument(createSeedData(), fiche, '# Old', saved)
    const approved = markDocumentApproved(first.data, first.document.id, later)
    expect(createSavedDocument(approved.data, fiche, '# New', latest).document.status).toBe('generated')
  })

  it('repeats the sections and detail level that were chosen', () => {
    const seed = createSeedData()
    const first = createSavedDocument(seed, fiche, buildDocumentMarkdown(seed, fiche), saved)
    const preview = buildDocumentRegenerationPreview(first.data, first.document.id)
    expect(preview.options).toMatchObject(fiche)
    expect(preview.content).not.toContain('## Known Issues')
    expect(preview.content).toContain('Detail level: compact')
    expect(preview.summary.changedHeadings).toEqual([])
  })

  it('regenerates a template document with its template, and explains when the template is gone', () => {
    const seed = createSeedData()
    const template: Template = { ...seed.templates[0], id: 'tpl-own', templateType: 'markdown_document', name: 'Own', content: { markdownDocument: { body: '# Own layout {{asset.name}} at {{asset.ipAddress}}', supportedScopes: ['asset'] } }, isBuiltIn: false }
    const data = { ...seed, templates: [template, ...seed.templates] }
    const first = createSavedDocument(data, { ...fiche, templateId: 'tpl-own' }, '# Own layout LP-MAG-02 at 192.168.40.22', saved)
    const changed = { ...first.data, assets: first.data.assets.map((item) => item.id === fiche.scopeId ? { ...item, ipAddress: '192.168.40.99' } : item) }
    expect(regenerateSavedDocument(changed, first.document.id, latest).document.content).toBe('# Own layout LP-MAG-02 at 192.168.40.99')
    expect(() => buildDocumentRegenerationPreview({ ...changed, templates: seed.templates }, first.document.id)).toThrow(/template/i)
  })

  it('keeps the standard document and a template document about one record apart', () => {
    const seed = createSeedData()
    const template: Template = { ...seed.templates[0], id: 'tpl-own', name: 'Own layout', isBuiltIn: false }
    const standard = createSavedDocument({ ...seed, templates: [template, ...seed.templates] }, fiche, '# Standard', saved)
    const approved = markDocumentApproved(standard.data, standard.document.id, later)
    const own = createSavedDocument(approved.data, { ...fiche, templateId: 'tpl-own' }, '# Own', latest)

    expect(own.document.id).not.toBe(standard.document.id)
    expect(own.document.title).toBe(`${standard.document.title} (Own layout)`)
    expect(own.data.documents.find((item) => item.id === standard.document.id)).toMatchObject({ status: 'approved', content: '# Standard' })
    expect(createSavedDocument(own.data, { ...fiche, templateId: 'tpl-own' }, '# Own 2', latest).document.id).toBe(own.document.id)
  })

  it('refuses to regenerate a document whose record is gone instead of documenting another one', () => {
    const first = createSavedDocument(createSeedData(), fiche, '# Old', saved)
    const without = { ...first.data, assets: first.data.assets.filter((item) => item.id !== fiche.scopeId) }
    expect(() => regenerateSavedDocument(without, first.document.id, latest)).toThrow(/existing asset/)
  })

  it('keeps older workspace documents that were saved with a leftover record scope working', () => {
    const seed = createSeedData()
    const first = createSavedDocument(seed, { ...fiche, documentType: 'renewal report' }, '# Old', saved)
    const document = { ...first.document, generationOptions: undefined }
    const preview = buildDocumentRegenerationPreview({ ...first.data, documents: [document] }, document.id)
    expect(preview.content).toContain('## Renewal Report')
  })
})

describe('stale documents', () => {
  const stale = (data: ReturnType<typeof createSeedData>) => documentLifecycleSummary(data, 'ws-acme').stale.map((item) => item.id)

  it('marks a workspace document stale when any record of the workspace changed later', () => {
    const first = createSavedDocument(createSeedData(), handover, '# Old', saved)
    expect(stale(first.data)).not.toContain(first.document.id)
    const user = first.data.users.find((item) => item.workspaceId === 'ws-acme')!
    expect(stale(touch(first.data, 'users', user.id))).toContain(first.document.id)
    const network = first.data.networkObjects.find((item) => item.workspaceId === 'ws-acme')!
    expect(stale(touch(first.data, 'networkObjects', network.id))).toContain(first.document.id)
    const foreign = first.data.assets.find((item) => item.workspaceId === 'ws-nova')!
    expect(stale(touch(first.data, 'assets', foreign.id))).not.toContain(first.document.id)
  })

  it('marks a workspace document stale when a record was archived later', () => {
    const first = createSavedDocument(createSeedData(), handover, '# Old', saved)
    const archived = { ...first.data, assets: first.data.assets.map((item) => item.id === 'ast-acme-lpmag02' ? { ...item, archivedAt: later } : item) }
    expect(stale(archived)).toContain(first.document.id)
  })

  it('marks a site document stale only for changes at that site', () => {
    const seed = createSeedData()
    const first = createSavedDocument(seed, { ...fiche, scope: 'site', scopeId: 'site-acme-wh', documentType: 'site handover' }, '# Old', saved)
    expect(stale(touch(first.data, 'assets', 'ast-acme-lpmag02'))).toContain(first.document.id)
    const elsewhere = seed.assets.find((item) => item.workspaceId === 'ws-acme' && item.siteId !== 'site-acme-wh')!
    expect(stale(touch(first.data, 'assets', elsewhere.id))).not.toContain(first.document.id)
  })

  it('marks a record document stale when a record it prints changed', () => {
    const seed = createSeedData()
    const user = seed.users.find((item) => item.workspaceId === 'ws-acme' && item.assetIds.length && item.locationId)!
    const procedure = seed.procedures.find((item) => item.workspaceId === 'ws-acme' && item.relatedAssetIds.length)!
    const asset = seed.assets.find((item) => item.id === fiche.scopeId)!
    const cases: Array<[SavedDocumentOptions, 'assets' | 'users' | 'services' | 'locations', string]> = [
      [fiche, 'services', asset.serviceIds[0]],
      [fiche, 'locations', asset.locationId],
      [{ ...fiche, scope: 'user', scopeId: user.id, documentType: 'user fiche' }, 'assets', user.assetIds[0]],
      [{ ...fiche, scope: 'user', scopeId: user.id, documentType: 'user fiche' }, 'locations', user.locationId],
      [{ ...fiche, scope: 'procedure', scopeId: procedure.id, documentType: 'procedure document' }, 'assets', procedure.relatedAssetIds[0]],
    ]
    for (const [options, collection, id] of cases) {
      const first = createSavedDocument(seed, options, '# Old', saved)
      expect(id, `${options.scope} ${collection}`).toBeTruthy()
      expect(stale(first.data)).not.toContain(first.document.id)
      expect(stale(touch(first.data, collection, id)), `${options.scope} ${collection}`).toContain(first.document.id)
    }
    const first = createSavedDocument(seed, fiche, '# Old', saved)
    const unrelated = seed.assets.find((item) => item.workspaceId === 'ws-acme' && item.id !== fiche.scopeId)!
    expect(stale(touch(first.data, 'assets', unrelated.id))).not.toContain(first.document.id)
  })

  it('does not count saving another document as a change of the source data', () => {
    const first = createSavedDocument(createSeedData(), handover, '# Old', saved)
    const second = createSavedDocument(first.data, fiche, '# Fiche', later)
    expect(stale(second.data)).not.toContain(first.document.id)
  })
})

describe('document records', () => {
  it('puts new audit events first', () => {
    const seed = createSeedData()
    const first = createSavedDocument(seed, fiche, '# Old', saved)
    const archived = archiveSavedDocument(first.data, first.document.id, later)
    expect(archived.data.auditEvents.slice(0, 2).map((event) => event.action)).toEqual(['archive', 'create'])
  })

  it('gives every record its own id, even in the same millisecond', () => {
    let data = createSeedData()
    for (const asset of data.assets) data = createSavedDocument(data, { ...fiche, workspaceId: asset.workspaceId, scopeId: `${'x'.repeat(60)}${asset.id}` }, '# Doc', saved).data
    for (const list of [data.documents, data.documentVersions, data.auditEvents]) expect(new Set(list.map((item) => item.id)).size).toBe(list.length)
  })
})
