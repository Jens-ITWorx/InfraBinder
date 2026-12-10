import type { BackupPayload } from './importExport'
import type { LocalFirstData } from '../types/dataContracts'
import { advancedSearchWorkspace } from './product'

export interface RoundtripVerification {
  ok: boolean
  counts: Record<string, number>
  mismatches: string[]
}

export interface IsolationVerification {
  ok: boolean
  leaks: string[]
}

export interface SecretScanFinding {
  path: string
  reason: string
  valuePreview: string
}

const secretKeyPattern = /(^|\.|_|\b)(password|secret|token|apikey|api_key|privatekey|private_key|licensekey|license_key)(\b|_|$)/i
const secretValuePattern = /\b(password|secret|api\s*key|license\s*key|private\s*key|bearer\s+[a-z0-9._-]+|token\s+[a-z0-9._-]+)\b/i
const allowedDocumentationCopy = [
  'passwords, secrets, api keys and tokens',
  'do not store passwords',
  'password-manager',
  'license keys in infrabinder',
  'do not store license keys',
  'api tokens',
  'private keys',
  'secret-like',
]

export function verifyAllDataRoundtrip(original: LocalFirstData, imported: LocalFirstData): RoundtripVerification {
  const keys = [
    'workspaces',
    'sites',
    'locations',
    'users',
    'assets',
    'services',
    'procedures',
    'knownIssues',
    'vendors',
    'licenses',
    'contracts',
    'networkObjects',
    'racks',
    'rackUnits',
    'captureNotes',
    'attachments',
    'documents',
    'documentVersions',
    'packExports',
    'tags',
    'savedViews',
    'templates',
  ] as const
  const counts = Object.fromEntries(keys.map((key) => [key, imported[key].length]))
  const mismatches = keys
    .filter((key) => original[key].length !== imported[key].length)
    .map((key) => `${key}: expected ${original[key].length}, received ${imported[key].length}`)
  const blobLeak = imported.attachments.some((attachment) => Boolean(attachment.blobDataUrl))
  if (blobLeak) mismatches.push('attachments: blobDataUrl should not roundtrip through JSON export')
  return { ok: mismatches.length === 0, counts, mismatches }
}

export function verifyWorkspaceIsolation(data: LocalFirstData, sourceWorkspaceId: string, targetWorkspaceId: string): IsolationVerification {
  const leaks: string[] = []
  const sourceWorkspace = data.workspaces.find((workspace) => workspace.id === sourceWorkspaceId)
  const targetWorkspace = data.workspaces.find((workspace) => workspace.id === targetWorkspaceId)
  if (!sourceWorkspace || !targetWorkspace) return { ok: false, leaks: ['Workspace not found'] }

  const sourceTerms = [
    'LP-MAG-02',
    'Warehouse Operations VLAN',
    'Zebra Technologies',
    'Printer follow-up',
    'Labelprinter resetten',
    'ACME Logistics',
  ]
  sourceTerms.forEach((term) => {
    const results = advancedSearchWorkspace(data, targetWorkspaceId, term, { archived: 'with' })
    if (results.length) leaks.push(`Search leak into ${targetWorkspace.name}: ${term}`)
  })

  checkWorkspaceScoped(data.tags, sourceWorkspaceId, targetWorkspaceId, 'tags', leaks)
  checkWorkspaceScoped(data.savedViews, sourceWorkspaceId, targetWorkspaceId, 'savedViews', leaks)
  checkWorkspaceScoped(data.networkObjects, sourceWorkspaceId, targetWorkspaceId, 'networkObjects', leaks)
  checkWorkspaceScoped(data.racks, sourceWorkspaceId, targetWorkspaceId, 'racks', leaks)
  checkWorkspaceScoped(data.rackUnits, sourceWorkspaceId, targetWorkspaceId, 'rackUnits', leaks)
  checkWorkspaceScoped(data.vendors, sourceWorkspaceId, targetWorkspaceId, 'vendors', leaks)
  checkWorkspaceScoped(data.documents, sourceWorkspaceId, targetWorkspaceId, 'documents', leaks)
  checkWorkspaceScoped(data.documentVersions, sourceWorkspaceId, targetWorkspaceId, 'documentVersions', leaks)
  checkWorkspaceScoped(data.procedureRuns, sourceWorkspaceId, targetWorkspaceId, 'procedureRuns', leaks)
  checkWorkspaceScoped(data.commandSnippets, sourceWorkspaceId, targetWorkspaceId, 'commandSnippets', leaks)
  checkWorkspaceScoped(data.captureNotes, sourceWorkspaceId, targetWorkspaceId, 'captureNotes', leaks)

  data.templates.forEach((template) => {
    const record = template as unknown as Record<string, unknown>
    if ('workspaceId' in record) leaks.push(`Template contains workspaceId: ${template.name}`)
    if (JSON.stringify(template).includes(sourceWorkspace.name)) leaks.push(`Template contains source workspace name: ${template.name}`)
  })

  return { ok: leaks.length === 0, leaks }
}

export function scanForSecretLikeContent(value: unknown) {
  const findings: SecretScanFinding[] = []
  scan(value, 'root', findings)
  return { ok: findings.length === 0, findings }
}

export function summarizeBackupPayload(payload: BackupPayload) {
  return {
    scope: payload.meta.scope,
    workspaces: payload.data.workspaces.length,
    assets: payload.data.assets.length,
    networkObjects: payload.data.networkObjects.length,
    vendors: payload.data.vendors.length,
    templates: payload.data.templates.length,
    documents: payload.data.documents.length + payload.data.documentVersions.length,
    tags: payload.data.tags.length,
    hasAttachmentBlobData: payload.data.attachments.some((attachment) => Boolean(attachment.blobDataUrl)),
  }
}

function checkWorkspaceScoped(items: { id: string; workspaceId: string }[], sourceWorkspaceId: string, targetWorkspaceId: string, label: string, leaks: string[]) {
  const sourceIds = new Set(items.filter((item) => item.workspaceId === sourceWorkspaceId).map((item) => item.id))
  items.filter((item) => item.workspaceId === targetWorkspaceId).forEach((item) => {
    if (sourceIds.has(item.id)) leaks.push(`${label} id reused across workspaces: ${item.id}`)
  })
}

function scan(value: unknown, path: string, findings: SecretScanFinding[]) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => scan(item, `${path}.${index}`, findings))
    return
  }
  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, child]) => {
      const nextPath = `${path}.${key}`
      if (secretKeyPattern.test(key) && !isAllowedDocumentationCopy(String(child))) {
        findings.push({ path: nextPath, reason: 'secret-like field name', valuePreview: preview(child) })
      }
      scan(child, nextPath, findings)
    })
    return
  }
  if (typeof value === 'string' && secretValuePattern.test(value) && !isAllowedDocumentationCopy(value)) {
    findings.push({ path, reason: 'secret-like text value', valuePreview: preview(value) })
  }
}

function isAllowedDocumentationCopy(value: string) {
  const normalized = value.toLowerCase()
  return allowedDocumentationCopy.some((allowed) => normalized.includes(allowed))
}

function preview(value: unknown) {
  return String(value ?? '').replace(/\s+/g, ' ').slice(0, 120)
}
