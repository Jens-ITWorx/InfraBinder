import type { DocumentationPack } from './documentationPackTypes'
import type { LocalFirstData } from '../types/dataContracts'
import { byWorkspace } from './workspaceSelectors'

type SearchIndexItem = {
  type: string
  title: string
  file: string
  context: string
}

export function buildStaticDocumentationSite(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): DocumentationPack {
  const workspace = data.workspaces.find((item) => item.id === workspaceId && !item.archivedAt)
  if (!workspace) throw new Error('Workspace not found')

  const assets = byWorkspace(data.assets, workspaceId)
  const services = byWorkspace(data.services, workspaceId)
  const network = byWorkspace(data.networkObjects, workspaceId)
  const procedures = byWorkspace(data.procedures, workspaceId)
  const knownIssues = byWorkspace(data.knownIssues, workspaceId)
  const vendors = byWorkspace(data.vendors, workspaceId)
  const licenses = byWorkspace(data.licenses, workspaceId)
  const contracts = byWorkspace(data.contracts, workspaceId)
  const documents = byWorkspace(data.documents, workspaceId)
  const attachments = byWorkspace(data.attachments, workspaceId)
  const searchIndex: SearchIndexItem[] = [
    ...assets.map((item) => ({ type: 'Asset', title: item.name, file: 'assets.html', context: item.assetTag || item.ipAddress })),
    ...services.map((item) => ({ type: 'Service', title: item.name, file: 'services.html', context: item.criticality })),
    ...network.map((item) => ({ type: 'Network', title: item.name, file: 'network.html', context: item.networkType })),
    ...procedures.map((item) => ({ type: 'Procedure', title: item.title, file: 'procedures.html', context: item.category })),
    ...knownIssues.map((item) => ({ type: 'Known Issue', title: item.title, file: 'known-issues.html', context: item.status })),
    ...vendors.map((item) => ({ type: 'Vendor', title: item.name, file: 'vendors.html', context: item.vendorType })),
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
    ]),
    htmlFile('assets.html', `${workspace.name} assets`, now, [table(['Name', 'Type', 'Asset tag', 'IP'], assets.map((item) => [item.name, item.assetType, item.assetTag, item.ipAddress]))]),
    htmlFile('services.html', `${workspace.name} services`, now, [table(['Name', 'Criticality', 'Owner', 'Purpose'], services.map((item) => [item.name, item.criticality, item.owner, item.purpose]))]),
    htmlFile('network.html', `${workspace.name} network`, now, [table(['Name', 'Type', 'Status', 'CIDR/IP'], network.map((item) => [item.name, item.networkType, item.status, item.cidr ?? item.ipAddress ?? '']))]),
    htmlFile('procedures.html', `${workspace.name} procedures`, now, [table(['Title', 'Category', 'Purpose'], procedures.map((item) => [item.title, item.category, item.purpose]))]),
    htmlFile('known-issues.html', `${workspace.name} known issues`, now, [table(['Title', 'Status', 'Impact'], knownIssues.map((item) => [item.title, item.status, item.impact]))]),
    htmlFile('vendors.html', `${workspace.name} vendors`, now, [table(['Name', 'Type', 'Support'], vendors.map((item) => [item.name, item.vendorType, item.supportEmail || item.supportUrl]))]),
    htmlFile('renewals.html', `${workspace.name} renewals`, now, [table(['Type', 'Name', 'Renewal', 'Expiry/End'], [
      ...licenses.map((item) => ['License', item.name, item.renewalDate, item.expiryDate]),
      ...contracts.map((item) => ['Contract', item.name, item.renewalDate, item.endDate]),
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
      '<nav><a href="index.html">Overview</a><a href="assets.html">Assets</a><a href="services.html">Services</a><a href="network.html">Network</a><a href="documents.html">Documents</a></nav>',
      `<p class="meta">Generated at: ${escapeHtml(generatedAt)} - Data source: local-first browser data</p>`,
      ...body,
      '</body>',
      '</html>',
    ].join('\n'),
  }
}

function table(headers: string[], rows: string[][]) {
  if (!rows.length) return '<p>No records in this section.</p>'
  return `<table><thead><tr>${headers.map((header) => h('th', header)).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => h('td', cell)).join('')}</tr>`).join('')}</tbody></table>`
}

function list(items: string[]) {
  return `<ul>${items.map((item) => h('li', item)).join('')}</ul>`
}

function h(tag: string, value: string) {
  return `<${tag}>${escapeHtml(value)}</${tag}>`
}

function escapeHtml(value: unknown) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'workspace'
}
