import type { DocumentationPack } from './documentationPackTypes'
import type { LocalFirstData } from '../types/dataContracts'
import { linkedNames, nameOf } from './markdownFormat'
import { scopeWorkspaceData } from './workspaceDataScope'
import { contractTypeLabel, licenseTypeLabel } from './vendors'
import { buildMissingInformation } from './workspaceMissingInformation'

const pages = [
  ['index.html', 'Overview'],
  ['assets.html', 'Assets'],
  ['services.html', 'Services'],
  ['network.html', 'Network'],
  ['procedures.html', 'Procedures'],
  ['known-issues.html', 'Known issues'],
  ['vendors.html', 'Vendors'],
  ['renewals.html', 'Renewals'],
  ['documents.html', 'Documents'],
  ['attachments.html', 'Attachments'],
]

type SearchIndexItem = {
  type: string
  title: string
  file: string
  context: string
}

export function buildStaticDocumentationSite(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): DocumentationPack {
  const workspace = data.workspaces.find((item) => item.id === workspaceId && !item.archivedAt)
  if (!workspace) throw new Error('Workspace not found')

  const scoped = scopeWorkspaceData(data, workspaceId)
  const { sites, locations, users, assets, services, networkObjects: network, procedures, knownIssues, vendors, licenses, contracts, documents, attachments } = scoped
  const place = (item: { siteId?: string; locationId?: string }) => [nameOf(sites, item.siteId), nameOf(locations, item.locationId)].filter(Boolean).join(' / ')
  const searchIndex: SearchIndexItem[] = [
    ...assets.map((item) => ({ type: 'Asset', title: item.name, file: 'assets.html', context: item.assetTag || item.ipAddress })),
    ...services.map((item) => ({ type: 'Service', title: item.name, file: 'services.html', context: item.criticality })),
    ...network.map((item) => ({ type: 'Network', title: item.name, file: 'network.html', context: item.networkType })),
    ...procedures.map((item) => ({ type: 'Procedure', title: item.title, file: 'procedures.html', context: item.category })),
    ...knownIssues.map((item) => ({ type: 'Known Issue', title: item.title, file: 'known-issues.html', context: item.status })),
    ...vendors.map((item) => ({ type: 'Vendor', title: item.name, file: 'vendors.html', context: item.vendorType })),
    ...licenses.map((item) => ({ type: 'License', title: item.name, file: 'renewals.html', context: licenseTypeLabel(item.licenseType) })),
    ...contracts.map((item) => ({ type: 'Contract', title: item.name, file: 'renewals.html', context: contractTypeLabel(item.contractType) })),
    ...documents.map((item) => ({ type: 'Document', title: item.title, file: 'documents.html', context: item.documentType })),
    ...attachments.map((item) => ({ type: 'Attachment', title: item.fileName, file: 'attachments.html', context: item.category })),
  ]

  const files = [
    htmlFile('index.html', workspace.name, now, [
      h('h1', workspace.name),
      h('p', 'Generated static documentation snapshot. Included: current workspace data only. Excluded: all other workspaces.'),
      list([
        `${assets.length} assets`,
        `${services.length} services`,
        `${network.length} network records`,
        `${procedures.length} procedures`,
        `${knownIssues.length} known issues`,
        `${vendors.length} vendors`,
        `${documents.length} saved documents`,
      ]),
      h('h2', 'Sites and locations'),
      table(['Site', 'Location', 'Notes'], [
        ...sites.map((item) => [item.name, item.address, item.notes]),
        ...locations.map((item) => [nameOf(sites, item.siteId), item.name, item.notes]),
      ]),
    ]),
    htmlFile('assets.html', `${workspace.name} assets`, now, [table(['Name', 'Type', 'Asset tag', 'IP', 'Location', 'Assigned user', 'Notes'], assets.map((item) => [item.name, item.assetType, item.assetTag, item.ipAddress, place(item), nameOf(users, item.assignedUserId), item.notes]))]),
    htmlFile('services.html', `${workspace.name} services`, now, [table(['Name', 'Criticality', 'Owner', 'Purpose', 'Escalation', 'Notes'], services.map((item) => [item.name, item.criticality, item.owner, item.purpose, item.escalation, item.notes]))]),
    htmlFile('network.html', `${workspace.name} network`, now, [table(['Name', 'Type', 'Status', 'CIDR/IP', 'Location', 'Notes'], network.map((item) => [item.name, item.networkType, item.status, item.cidr ?? item.ipAddress ?? '', place(item), item.notes]))]),
    htmlFile('procedures.html', `${workspace.name} procedures`, now, procedures.length
      ? procedures.flatMap((item) => [h('h2', item.title), h('p', [item.category, item.purpose].filter(Boolean).join(' - ')), numbered(item.steps), h('p', `Verification: ${item.verification || 'Not documented'}`), h('p', `Escalation: ${item.escalation || 'Not documented'}`)])
      : [table([], [])]),
    htmlFile('known-issues.html', `${workspace.name} known issues`, now, [table(['Title', 'Status', 'Impact', 'Symptoms', 'Workaround'], knownIssues.map((item) => [item.title, item.status, item.impact, item.symptoms, item.workaround]))]),
    htmlFile('vendors.html', `${workspace.name} vendors`, now, [table(['Name', 'Type', 'Support', 'Phone', 'Notes'], vendors.map((item) => [item.name, item.vendorType, item.supportEmail || item.supportUrl, item.supportPhone, item.notes]))]),
    htmlFile('renewals.html', `${workspace.name} renewals`, now, [table(['Type', 'Name', 'Vendor', 'Renewal', 'Expiry/End', 'Covers', 'Notes'], [
      ...licenses.map((item) => ['License', item.name, nameOf(vendors, item.vendorId), item.renewalDate, item.expiryDate, linkedNames([...item.linkedAssetIds, ...item.linkedServiceIds], [...assets, ...services], ''), item.notes]),
      ...contracts.map((item) => ['Contract', item.name, nameOf(vendors, item.vendorId), item.renewalDate, item.endDate, linkedNames([...item.linkedAssetIds, ...item.linkedServiceIds], [...assets, ...services], ''), [item.contactNotes, item.notes].filter(Boolean).join(' - ')]),
    ])]),
    htmlFile('documents.html', `${workspace.name} saved documents`, now, [table(['Title', 'Type', 'Status', 'Generated'], documents.map((item) => [item.title, item.documentType, item.status ?? 'generated', item.generatedAt]))]),
    htmlFile('attachments.html', `${workspace.name} attachments`, now, [table(['Filename', 'Category', 'Description'], attachments.map((item) => [item.fileName, item.category, item.description]))]),
    {
      name: 'search-index.json',
      type: 'json' as const,
      content: JSON.stringify(searchIndex, null, 2),
    },
  ]

  return {
    packType: 'full-workspace',
    workspace,
    generatedAt: now,
    folderName: `${slug(workspace.name)}-static-site`,
    files,
    attachments: [],
    counts: { sites: sites.length, assets: assets.length, services: services.length, attachments: 0, debt: buildMissingInformation(scoped, workspaceId).length },
    binaryFiles: [],
    includedCount: files.length,
    excludedCount: data.workspaces.filter((item) => item.id !== workspaceId && !item.archivedAt).length,
    scopeLabel: `${workspace.name} static site export`,
  }
}

function htmlFile(name: string, title: string, generatedAt: string, body: string[]) {
  return {
    name,
    type: 'markdown' as const,
    content: [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${escapeHtml(title)}</title>`,
      '<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:32px;line-height:1.5;color:#0f172a}table{border-collapse:collapse;width:100%;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;vertical-align:top}th{background:#f1f5f9}nav a{margin-right:12px;color:#4338ca}.meta{color:#475569;font-size:14px}</style>',
      '</head>',
      '<body>',
      `<nav>${pages.map(([file, label]) => `<a href="${file}">${label}</a>`).join('')}</nav>`,
      `<p class="meta">Generated at: ${escapeHtml(generatedAt)} - Data source: local-first browser data</p>`,
      ...body,
      '</body>',
      '</html>',
    ].join('\n'),
  }
}

function table(headers: string[], rows: Array<Array<string | undefined>>) {
  if (!rows.length) return '<p>No records in this section.</p>'
  return `<table><thead><tr>${headers.map((header) => h('th', header)).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => h('td', cell)).join('')}</tr>`).join('')}</tbody></table>`
}

function list(items: string[]) {
  return `<ul>${items.map((item) => h('li', item)).join('')}</ul>`
}

const numbered = (items: string[]) => `<ol>${items.map((item) => h('li', item)).join('')}</ol>`

function h(tag: string, value?: string) {
  return `<${tag}>${escapeHtml(value)}</${tag}>`
}

function escapeHtml(value: unknown) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'workspace'
}
