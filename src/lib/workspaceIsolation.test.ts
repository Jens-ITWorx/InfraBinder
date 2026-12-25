import { describe, expect, it } from 'vitest'
import type { LocalFirstData } from '../types/dataContracts'
import { buildAssistantDraft, buildAssistantPromptContext, type AssistantTask } from './assistant'
import { assistantTones } from './assistantTypes'
import { buildAttentionModel } from './attention'
import { buildDocumentationPack, hydrateDocumentationPackAttachmentFiles, type DocumentationPackType } from './documentationPacks'
import { renderMarkdownDocumentTemplate } from './documentTemplates'
import { buildAssetLifecycleReportMarkdown, buildAuditActivityReportMarkdown, buildSecurityExposureReportMarkdown, buildWorkspaceHealthReportMarkdown } from './reports'
import { createSeedData } from './repositorySeed'
import { buildStaticDocumentationSite } from './staticSiteExport'
import { buildDocumentMarkdown } from './workspaceMarkdown'
import type { DocumentOptions } from './workspaceTypes'

const own = 'ws-acme'
const marker = 'LEAK'
const at = '2026-07-01T08:00:00.000Z'
type Row = Record<string, unknown>

/** Enumerated and technical fields keep their value, otherwise the records would no longer be read at all. */
const technical = /^(status|networkType|criticality|category|vendorType|licenseType|contractType|captureType|reviewStatus|linkedObjectType|templateType|action|targetType|suggestedTargetType|blobDataUrl|storageRef|currency|type|supportLevel)$/

function ownRecords(withNetwork: boolean): LocalFirstData {
  const seed = createSeedData()
  const stamps = { createdAt: at, updatedAt: at }
  const only = <T extends { workspaceId: string }>(items: T[]) => items.filter((item) => item.workspaceId === own)
  const procedure = only(seed.procedures)[0]
  const document = only(seed.documents)[0]
  return {
    ...seed,
    workspaces: seed.workspaces.filter((item) => item.id === own),
    sites: only(seed.sites),
    locations: only(seed.locations),
    users: only(seed.users),
    assets: only(seed.assets),
    services: only(seed.services),
    procedures: only(seed.procedures),
    knownIssues: only(seed.knownIssues),
    vendors: only(seed.vendors),
    licenses: only(seed.licenses),
    contracts: only(seed.contracts),
    networkObjects: withNetwork ? only(seed.networkObjects) : [],
    racks: withNetwork ? only(seed.racks) : [],
    rackUnits: withNetwork ? only(seed.rackUnits) : [],
    ipAddressRecords: withNetwork ? [{ id: 'ip-own', workspaceId: own, ipAddress: '192.168.40.88', status: 'reserved', subnetId: 'net-acme-subnet40', linkedAssetId: 'ast-acme-lpmag02', linkedNetworkObjectId: '', linkedServiceIds: ['srv-acme-print'], notes: 'Own note', ...stamps }] : [],
    captureNotes: only(seed.captureNotes),
    attachments: [{ id: 'att-own', workspaceId: own, linkedObjectType: 'asset', linkedObjectId: 'ast-acme-lpmag02', fileName: 'own.txt', fileType: 'text/plain', fileSize: 4, description: 'Own file', category: 'asset_photo', storageRef: 'attachment:own', blobDataUrl: 'data:text/plain;base64,ZmFrZQ==', ...stamps }],
    procedureRuns: [{ id: 'run-own', workspaceId: own, procedureId: procedure.id, procedureTitle: procedure.title, status: 'active', startedAt: at, startedBy: 'local user', steps: [{ stepId: 's1', order: 1, title: 'Step', status: 'pending', notes: 'Own step note' }], verificationNotes: 'Own verification', ...stamps }] as unknown as LocalFirstData['procedureRuns'],
    commandSnippets: [{ id: 'cmd-own', workspaceId: own, title: 'Own command', category: 'general', command: 'whoami', description: 'Own command text', tags: [], relatedProcedureIds: [], relatedServiceIds: [], ...stamps }] as unknown as LocalFirstData['commandSnippets'],
    documents: only(seed.documents),
    documentVersions: seed.documentVersions.filter((item) => item.workspaceId === own),
    packExports: [{ id: 'pack-own', workspaceId: own, packType: 'full-workspace', title: 'Own pack', fileNames: ['a.md'], generatedAt: at, scopeType: 'workspace', metadata: { includedCount: 1, excludedCount: 0, folderName: 'own', scopeLabel: 'Own' }, createdAt: at }],
    tags: only(seed.tags),
    savedViews: only(seed.savedViews),
    templates: seed.templates,
    auditEvents: [{ id: 'audit-own', workspaceId: own, entityType: 'Document', entityId: document.id, action: 'export', timestamp: at, actor: 'local user', summary: 'Own event' }],
  }
}

function mark(value: unknown, key: string, path: string): unknown {
  if (Array.isArray(value)) return value.map((item, index) => mark(item, key, `${path}.${index}`))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, mark(item, name, `${path}.${name}`)]))
  if (typeof value !== 'string' || technical.test(key) || /^\d{4}-\d{2}-\d{2}/.test(value)) return value
  return /(^id|Id|Ids)$/.test(key) ? (value ? `${marker}-${value}` : value) : `${marker}_${path}`
}

function linkToForeign(record: Row, foreignIds: Record<string, string>, replace: boolean): Row {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => {
    const target = foreignIds[key]
    if (!target) return [key, value]
    if (Array.isArray(value)) return [key, [...value, target]]
    return [key, replace ? target : value]
  }))
}

/** Workspace A plus a second client whose every text carries a marker, with A's links also pointing at B's records. */
function twoClients(withNetwork: boolean): LocalFirstData {
  const first = ownRecords(withNetwork) as unknown as Record<string, Row[]>
  const source = ownRecords(true) as unknown as Record<string, Row[]>
  const first0 = (name: string) => `${marker}-${String(source[name][0].id)}`
  const foreignIds: Record<string, string> = {
    siteId: first0('sites'), locationId: first0('locations'), assetIds: first0('assets'), serviceIds: first0('services'), procedureIds: first0('procedures'),
    knownIssueIds: first0('knownIssues'), relatedAssetIds: first0('assets'), relatedServiceIds: first0('services'), relatedProcedureIds: first0('procedures'),
    linkedObjectIds: first0('assets'), linkedAssetIds: first0('assets'), linkedServiceIds: first0('services'), linkedContractIds: first0('contracts'), linkedVendorIds: first0('vendors'),
    linkedLocationIds: first0('locations'), linkedKnownIssueIds: first0('knownIssues'), assignedUserIds: first0('users'), assignedUserId: first0('users'), vendorId: first0('vendors'),
    documentAttachmentIds: first0('attachments'), parentNetworkObjectId: first0('networkObjects'), connectedNetworkObjectId: first0('networkObjects'), subnetId: first0('networkObjects'), linkedAssetId: first0('assets'),
    linkedNetworkObjectId: first0('networkObjects'), relatedObjectIds: first0('assets'), tagIds: first0('tags'),
  }
  return Object.fromEntries(Object.keys(first).map((collection) => {
    if (collection === 'templates') return [collection, first.templates]
    const records = first[collection].map((record) => linkToForeign(record, foreignIds, false))
    const strays = collection === 'workspaces' ? [] : first[collection].slice(0, 1).map((record) => ({ ...linkToForeign(record, foreignIds, true), id: `${String(record.id)}-stray` }))
    const foreign = source[collection].map((record, index) => mark(record, '', `${collection}_${index}`) as Row)
    return [collection, [...foreign, ...records, ...strays]]
  })) as unknown as LocalFirstData
}

const documentTypes: DocumentOptions['documentType'][] = [
  'user fiche', 'asset fiche', 'service description', 'procedure document', 'known issues report', 'missing information report', 'site handover', 'location overview', 'vendor summary',
  'license summary', 'contract summary', 'renewal report', 'support contact report', 'workspace vendor/license overview', 'network overview', 'vlan/subnet overview', 'switch port summary',
  'wifi/ap overview', 'firewall/internet summary', 'network missing information report', 'workspace handover',
]

const scopeCollections: Array<[DocumentOptions['scope'], keyof LocalFirstData | '']> = [
  ['full workspace', ''], ['site', 'sites'], ['location', 'locations'], ['user', 'users'], ['asset', 'assets'], ['service', 'services'], ['procedure', 'procedures'],
  ['known issue', 'knownIssues'], ['vendor', 'vendors'], ['license', 'licenses'], ['contract', 'contracts'], ['network', 'networkObjects'],
]

function expectNoLeak(output: string, label: string) {
  const position = output.indexOf(marker)
  expect(position < 0 ? '' : output.slice(Math.max(0, position - 120), position + 80), `${label} contains data of the other workspace`).toBe('')
}

describe.each([['with network records', true], ['without network records', false]])('workspace isolation of generated output (%s)', (_label, withNetwork) => {
  const data = twoClients(withNetwork)

  it('really contains a second client in every collection', () => {
    for (const [collection, records] of Object.entries(data)) {
      if (collection === 'templates') continue
      expect(JSON.stringify((records as unknown as Row[])[0]), collection).toContain(marker)
    }
  })

  it('keeps every document type, scope and detail level inside the workspace', () => {
    for (const documentType of documentTypes) {
      for (const [scope, collection] of scopeCollections) {
        const records = collection ? (data[collection] as unknown as Row[]).filter((record) => record.workspaceId === own) : []
        const ids = collection ? [undefined, `${marker}-unknown`, ...records.map((record) => String(record.id))] : [undefined]
        for (const scopeId of ids) {
          for (const detailLevel of ['compact', 'standard', 'extended'] as const) {
            const markdown = buildDocumentMarkdown(data, { workspaceId: own, scope, scopeId, documentType, detailLevel, includeRelations: true, includeKnownIssues: true, includeProcedures: true, includeMissingInfo: true, includeSupportNotes: true, includeNetworkSummary: true })
            expectNoLeak(markdown.replaceAll(`${marker}-unknown`, ''), `${documentType} / ${scope} / ${scopeId} / ${detailLevel}`)
          }
        }
      }
    }
  }, 60_000)

  it('keeps document templates inside the workspace', () => {
    const body = ['workspace.name', 'asset.name', 'asset.location', 'asset.site', 'service.name', 'procedure.title', 'location.name', 'vendor.name'].map((name) => `{{${name}}}`).join('\n')
    const template = { ...data.templates[0], templateType: 'markdown_document' as const, content: { markdownDocument: { body, supportedScopes: [] } } }
    for (const asset of data.assets.filter((item) => item.workspaceId === own)) {
      let output = ''
      try {
        output = renderMarkdownDocumentTemplate(data, template, { workspaceId: own, scope: 'asset', scopeId: asset.id, generatedAt: at })
      } catch (error) {
        output = String(error)
      }
      expectNoLeak(output, 'template')
    }
  })

  it('keeps every documentation pack, its JSON and its attachment files inside the workspace', async () => {
    const packs: Array<[DocumentationPackType, { siteId?: string; serviceId?: string }]> = [
      ['full-workspace', {}],
      ['missing-information', {}],
      ...data.sites.filter((site) => site.workspaceId === own).map((site): [DocumentationPackType, { siteId?: string }] => ['site-handover', { siteId: site.id }]),
      ...data.services.filter((service) => service.workspaceId === own).map((service): [DocumentationPackType, { serviceId?: string }] => ['service-runbook', { serviceId: service.id }]),
    ]
    for (const [packType, scope] of packs) {
      const pack = await hydrateDocumentationPackAttachmentFiles(buildDocumentationPack(data, { workspaceId: own, packType, ...scope }, at))
      expectNoLeak(pack.scopeLabel, `${packType} label`)
      for (const file of [...pack.files, ...pack.binaryFiles.map((item) => ({ name: item.name, content: item.name }))]) expectNoLeak(file.content, `${packType} / ${file.name}`)
    }
  }, 60_000)

  it('keeps the reports, the static site and the attention model inside the workspace', () => {
    expectNoLeak(buildWorkspaceHealthReportMarkdown(data, own, {}, at), 'health report')
    expectNoLeak(buildAssetLifecycleReportMarkdown(data, own, at), 'lifecycle report')
    expectNoLeak(buildSecurityExposureReportMarkdown(data, own, at), 'exposure report')
    expectNoLeak(buildAuditActivityReportMarkdown(data, own, at), 'audit report')
    expectNoLeak(JSON.stringify(buildAttentionModel(data, own, {}, at)), 'attention model')
    for (const file of buildStaticDocumentationSite(data, own, at).files) expectNoLeak(file.content, `static site / ${file.name}`)
  })

  it('keeps every assistant task inside the workspace', () => {
    const tasks: AssistantTask[] = ['capture_to_known_issue', 'missing_field_suggestions', 'workspace_health_summary', 'document_tone_rewrite', 'procedure_improvement', 'import_note_classification']
    for (const task of tasks) {
      for (const document of data.documents) expectNoLeak(JSON.stringify(buildAssistantDraft(data, own, { task, documentId: document.id }, at)), `${task} of ${document.id}`)
      for (const includeCaptureId of [undefined, ...data.captureNotes.map((note) => note.id)]) {
        for (const tone of assistantTones) expectNoLeak(JSON.stringify(buildAssistantDraft(data, own, { task, includeCaptureId, tone }, at)), `${task} / ${tone}`)
        expectNoLeak(JSON.stringify(buildAssistantPromptContext(data, own, { task, includeCaptureId }, at)), `${task} context`)
      }
    }
  })
})
