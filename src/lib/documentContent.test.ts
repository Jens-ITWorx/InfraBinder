import { describe, expect, it } from 'vitest'
import { changeDocumentOptions, documentScopeProblem, documentScopeRecords, documentTypeRules, type DocumentSection, type DocumentType } from './documentScopes'
import { createSeedData } from './repositorySeed'
import { buildDocumentMarkdown } from './workspaceMarkdown'
import type { DocumentOptions } from './workspaceTypes'

const at = '2026-07-01T08:00:00.000Z'

function richData() {
  const seed = createSeedData()
  const own = <T extends { workspaceId: string }>(items: T[]) => items.filter((item) => item.workspaceId === 'ws-acme')
  const user = own(seed.users)[0]
  const asset = own(seed.assets).find((item) => item.id === 'ast-acme-lpmag02')!
  const service = own(seed.services).find((item) => item.id === 'srv-acme-print')!
  return createSeedData({
    assets: seed.assets.map((item) => item.id === asset.id ? { ...item, assignedUserId: user.id, notes: 'Asset note text', macAddress: '00:07:4D:AA:BB:CC' } : item),
    services: seed.services.map((item) => item.id === service.id ? { ...item, notes: 'Service note text' } : item),
    sites: seed.sites.map((item) => ({ ...item, notes: `Site note ${item.id}` })),
    locations: seed.locations.map((item) => ({ ...item, notes: `Location note ${item.id}` })),
    licenses: seed.licenses.map((item) => ({ ...item, notes: `License note ${item.id}`, linkedServiceIds: ['srv-acme-print'] })),
    contracts: seed.contracts.map((item) => ({ ...item, notes: `Contract note ${item.id}`, contactNotes: `Contact note ${item.id}`, linkedAssetIds: item.workspaceId === 'ws-acme' ? [asset.id] : [] })),
    vendors: seed.vendors.map((item) => ({ ...item, linkedAssetIds: item.workspaceId === 'ws-acme' ? [asset.id] : [], linkedServiceIds: item.workspaceId === 'ws-acme' ? [service.id] : [] })),
    commandSnippets: [{ id: 'cmd-1', workspaceId: 'ws-acme', title: 'Restart spooler', platform: 'powershell', command: 'Restart-Service Spooler', description: 'Clears the queue', riskLevel: 'low', relatedProcedureIds: own(seed.procedures).map((item) => item.id), relatedServiceIds: [], createdAt: at, updatedAt: at }],
  })
}

const data = richData()
const preferred: Record<string, string> = { asset: 'ast-acme-lpmag02', service: 'srv-acme-print', site: 'site-acme-wh' }

function options(documentType: DocumentType, change: Partial<DocumentOptions> = {}): DocumentOptions {
  const scope = documentTypeRules[documentType].scopes[0]
  const records = documentScopeRecords(data, 'ws-acme', scope)
  return {
    workspaceId: 'ws-acme', documentType, scope, scopeId: records.find((item) => item.id === preferred[scope])?.id ?? records[0]?.id, detailLevel: 'standard',
    includeRelations: true, includeKnownIssues: true, includeProcedures: true, includeMissingInfo: true, includeSupportNotes: true, includeNetworkSummary: true, ...change,
  }
}
const render = (documentType: DocumentType, change?: Partial<DocumentOptions>) =>
  buildDocumentMarkdown(data, options(documentType, change)).replace(/^(Generated at|Detail level): .*$/gm, '')
const types = Object.keys(documentTypeRules) as DocumentType[]

describe('generated document content', () => {
  it('writes a user fiche about the user', () => {
    const user = data.users.find((item) => item.workspaceId === 'ws-acme')!
    const markdown = render('user fiche')
    for (const value of [`## User: ${user.displayName}`, user.email, user.role, user.department, user.accessNotes, user.supportNotes, 'LP-MAG-02']) expect(markdown).toContain(value)
    expect(markdown).not.toContain('Workspace Overview')
  })

  it('writes a known issues report with the issues themselves, for the workspace, a site or one issue', () => {
    const issues = data.knownIssues.filter((item) => item.workspaceId === 'ws-acme')
    const markdown = render('known issues report')
    for (const issue of issues) for (const value of [issue.title, issue.symptoms, issue.workaround]) expect(markdown).toContain(value)
    const single = render('known issues report', { scope: 'known issue', scopeId: issues[0].id })
    expect(single).toContain(issues[0].title)
    for (const other of issues.slice(1)) expect(single).not.toContain(other.title)
  })

  it('writes a missing information report limited to its scope', () => {
    const markdown = render('missing information report')
    expect(markdown).toContain('## Missing Information Report')
    expect(markdown).toMatch(/\| Total \| [1-9]\d* \|/)
    const site = render('missing information report', { scope: 'site', scopeId: 'site-acme-wh' })
    expect(site).not.toContain('FW-ACME-01')
    expect(site.length).toBeLessThan(markdown.length)
  })

  it('refuses a scope that does not fit the type instead of picking the first asset', () => {
    for (const change of [{ scope: 'site', scopeId: 'site-acme-wh' }, { scope: 'asset', scopeId: undefined }, { scope: 'asset', scopeId: 'gone' }] as Partial<DocumentOptions>[]) {
      const markdown = render('asset fiche', change)
      expect(markdown).toContain('## Document not generated')
      expect(markdown).not.toMatch(/## Asset:/)
      expect(documentScopeProblem(data, options('asset fiche', change))).not.toBe('')
    }
  })

  it('moves the scope and record along when another document type is chosen', () => {
    const next = changeDocumentOptions(data, options('asset fiche'), { documentType: 'site handover' })
    expect(next.scope).toBe('site')
    expect(data.sites.find((item) => item.id === next.scopeId)?.workspaceId).toBe('ws-acme')
    expect(changeDocumentOptions(data, next, { documentType: 'renewal report' })).toMatchObject({ scope: 'full workspace', scopeId: undefined })
  })

  it.each(types)('gives every detail level of the %s its own content', (documentType) => {
    const [compact, standard, extended] = (['compact', 'standard', 'extended'] as const).map((detailLevel) => render(documentType, { detailLevel }))
    expect(standard.length).toBeGreaterThan(compact.length)
    expect(extended.length).toBeGreaterThan(standard.length)
  })

  it.each(types)('lets every optional section offered for the %s change the document', (documentType) => {
    for (const section of documentTypeRules[documentType].sections) {
      expect(render(documentType, { [section]: false } as Partial<Record<DocumentSection, boolean>>).length, section).toBeLessThan(render(documentType).length)
    }
  })

  it('prints the notes, people and addresses people stored', () => {
    const user = data.users.find((item) => item.workspaceId === 'ws-acme')!
    const asset = render('asset fiche')
    for (const value of ['Asset note text', user.displayName, '00:07:4D:AA:BB:CC']) expect(asset).toContain(value)
    expect(render('asset fiche', { includeSupportNotes: false })).not.toContain('Asset note text')
    expect(render('service description')).toContain('Service note text')
    expect(render('site handover')).toContain('Location note loc-')
    expect(render('license summary')).toContain('License note')
    expect(render('contract summary')).toContain('Contract note')
    expect(render('contract summary')).toContain('Contact note')
  })

  it('keeps a table intact when a value holds a pipe or line break', () => {
    const awkward = { ...data, assets: data.assets.map((item) => item.id === 'ast-acme-lpmag02' ? { ...item, model: 'ZD|420\nrev 2' } : item) }
    expect(buildDocumentMarkdown(awkward, options('asset fiche'))).toContain('ZD\\|420 rev 2 |')
  })
})
