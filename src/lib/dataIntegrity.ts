import type {
  Asset,
  Attachment,
  NetworkObject,
} from '../types'
import type { EntityCollection, LocalFirstData } from '../types/dataContracts'

export type IntegritySeverity = 'critical' | 'warning' | 'info'

export type IntegrityIssueCode =
  | 'broken_relation'
  | 'cross_workspace_relation'
  | 'orphaned_attachment'
  | 'attachment_missing_blob'
  | 'duplicate_id'
  | 'duplicate_workspace_name'
  | 'missing_required_field'
  | 'archived_reference'
  | 'template_customer_data'
  | 'document_missing_source'
  | 'document_version_missing_document'

export interface DataIntegrityIssue {
  id: string
  code: IntegrityIssueCode
  severity: IntegritySeverity
  collection: EntityCollection | 'data'
  entityId: string
  workspaceId?: string
  title: string
  detail: string
}

export interface DataIntegrityReport {
  generatedAt: string
  items: DataIntegrityIssue[]
  counts: Record<IntegritySeverity, number>
}

type RelationTarget = {
  collection: EntityCollection
  ids: Set<string>
  workspaceById: Map<string, string | undefined>
  archivedById: Set<string>
}

// The scan depends only on the data snapshot (`now` is just the report stamp), so every
// workspace health check on the same snapshot reuses one scan.
const scanCache = new WeakMap<LocalFirstData, DataIntegrityIssue[]>()

export function scanDataIntegrity(data: LocalFirstData, now = new Date().toISOString()): DataIntegrityReport {
  const cached = scanCache.get(data)
  const items = cached ? [...cached] : runIntegrityChecks(data)
  if (!cached) scanCache.set(data, [...items])
  return {
    generatedAt: now,
    items,
    counts: {
      critical: items.filter((item) => item.severity === 'critical').length,
      warning: items.filter((item) => item.severity === 'warning').length,
      info: items.filter((item) => item.severity === 'info').length,
    },
  }
}

function runIntegrityChecks(data: LocalFirstData): DataIntegrityIssue[] {
  const items: DataIntegrityIssue[] = []
  const relationTargets = buildRelationTargets(data)

  checkDuplicateIds(data, items)
  checkDuplicateWorkspaceNames(data, items)
  checkRequiredFields(data, items)
  checkAssetRelations(data, relationTargets, items)
  checkNetworkRelations(data, relationTargets, items)
  checkRackRelations(data, relationTargets, items)
  checkCommandSnippetRelations(data, relationTargets, items)
  checkAttachments(data, relationTargets, items)
  checkTemplates(data, items)
  checkDocuments(data, relationTargets, items)
  return items
}

export function buildDataIntegrityReportMarkdown(report: DataIntegrityReport, now = report.generatedAt) {
  const lines = [
    '# InfraBinder Data Integrity Report',
    '',
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    '',
    '## Summary',
    '',
    `- Critical: ${report.counts.critical}`,
    `- Warning: ${report.counts.warning}`,
    `- Info: ${report.counts.info}`,
    '',
    '## Findings',
    '',
  ]
  if (!report.items.length) {
    lines.push('No integrity issues found.')
  } else {
    report.items.forEach((item) => {
      lines.push(`- **${item.severity.toUpperCase()}** ${item.title}`)
      lines.push(`  - Code: ${item.code}`)
      lines.push(`  - Object: ${item.collection}/${item.entityId}`)
      lines.push(`  - Detail: ${item.detail}`)
    })
  }
  lines.push('', '## Notes', '', 'No automatic fixes were applied.')
  return lines.join('\n')
}

function checkDuplicateIds(data: LocalFirstData, items: DataIntegrityIssue[]) {
  const seen = new Map<string, string>()
  collections(data).forEach(([collection, records]) => {
    records.forEach((record) => {
      const key = record.id
      if (seen.has(key)) {
        items.push(issue('duplicate_id', 'critical', collection, record.id, record.workspaceId, 'Duplicate record ID', `ID ${key} also appears in ${seen.get(key)}.`))
      } else {
        seen.set(key, collection)
      }
    })
  })
}

function checkDuplicateWorkspaceNames(data: LocalFirstData, items: DataIntegrityIssue[]) {
  const seen = new Map<string, string>()
  data.workspaces.forEach((workspace) => {
    const key = normalize(workspace.name)
    if (seen.has(key)) {
      items.push(issue('duplicate_workspace_name', 'warning', 'workspaces', workspace.id, workspace.id, 'Duplicate workspace name', `Workspace name "${workspace.name}" is used more than once.`))
    } else {
      seen.set(key, workspace.id)
    }
  })
}

function checkRequiredFields(data: LocalFirstData, items: DataIntegrityIssue[]) {
  data.workspaces.forEach((workspace) => {
    if (!workspace.name.trim()) items.push(issue('missing_required_field', 'critical', 'workspaces', workspace.id, workspace.id, 'Workspace missing name', 'Workspace name is required.'))
  })
  data.assets.forEach((asset) => {
    if (!asset.name.trim()) items.push(issue('missing_required_field', 'critical', 'assets', asset.id, asset.workspaceId, 'Asset missing name', 'Asset name is required.'))
  })
  data.services.forEach((service) => {
    if (!service.name.trim()) items.push(issue('missing_required_field', 'critical', 'services', service.id, service.workspaceId, 'Service missing name', 'Service name is required.'))
  })
  data.procedures.forEach((procedure) => {
    if (!procedure.title.trim()) items.push(issue('missing_required_field', 'critical', 'procedures', procedure.id, procedure.workspaceId, 'Procedure missing title', 'Procedure title is required.'))
  })
  data.commandSnippets.forEach((snippet) => {
    if (!snippet.title.trim()) items.push(issue('missing_required_field', 'critical', 'commandSnippets', snippet.id, snippet.workspaceId, 'Command snippet missing title', 'Command snippet title is required.'))
    if (!snippet.command.trim()) items.push(issue('missing_required_field', 'critical', 'commandSnippets', snippet.id, snippet.workspaceId, 'Command snippet missing command', 'Command text is required.'))
  })
}

function checkAssetRelations(data: LocalFirstData, targets: Record<string, RelationTarget>, items: DataIntegrityIssue[]) {
  data.assets.forEach((asset) => {
    checkOne(asset, 'siteId', asset.siteId, targets.sites, 'assets', items)
    checkOne(asset, 'locationId', asset.locationId, targets.locations, 'assets', items)
    checkOne(asset, 'assignedUserId', asset.assignedUserId, targets.users, 'assets', items)
    asset.serviceIds.forEach((id) => checkOne(asset, 'serviceIds', id, targets.services, 'assets', items))
    asset.procedureIds.forEach((id) => checkOne(asset, 'procedureIds', id, targets.procedures, 'assets', items))
    asset.knownIssueIds.forEach((id) => checkOne(asset, 'knownIssueIds', id, targets.knownIssues, 'assets', items))
  })
}

function checkNetworkRelations(data: LocalFirstData, targets: Record<string, RelationTarget>, items: DataIntegrityIssue[]) {
  data.networkObjects.forEach((networkObject) => {
    checkOne(networkObject, 'siteId', networkObject.siteId, targets.sites, 'networkObjects', items)
    checkOne(networkObject, 'locationId', networkObject.locationId, targets.locations, 'networkObjects', items)
    networkObject.linkedAssetIds.forEach((id) => checkOne(networkObject, 'linkedAssetIds', id, targets.assets, 'networkObjects', items))
    networkObject.linkedServiceIds.forEach((id) => checkOne(networkObject, 'linkedServiceIds', id, targets.services, 'networkObjects', items))
    networkObject.linkedVendorIds.forEach((id) => checkOne(networkObject, 'linkedVendorIds', id, targets.vendors, 'networkObjects', items))
    networkObject.linkedContractIds.forEach((id) => checkOne(networkObject, 'linkedContractIds', id, targets.contracts, 'networkObjects', items))
  })
}

function checkAttachments(data: LocalFirstData, targets: Record<string, RelationTarget>, items: DataIntegrityIssue[]) {
  const targetMap: Record<Attachment['linkedObjectType'], RelationTarget> = {
    workspace: targets.workspaces,
    site: targets.sites,
    location: targets.locations,
    asset: targets.assets,
    user: targets.users,
    service: targets.services,
    procedure: targets.procedures,
    knownIssue: targets.knownIssues,
    captureNote: targets.captureNotes,
    document: targets.documents,
    vendor: targets.vendors,
    license: targets.licenses,
    contract: targets.contracts,
    networkObject: targets.networkObjects,
    rack: targets.racks,
  }
  data.attachments.forEach((attachment) => {
    const target = targetMap[attachment.linkedObjectType]
    if (!target?.ids.has(attachment.linkedObjectId)) {
      items.push(issue('orphaned_attachment', 'warning', 'attachments', attachment.id, attachment.workspaceId, 'Attachment points to missing object', `${attachment.fileName} points to ${attachment.linkedObjectType}/${attachment.linkedObjectId}.`))
    }
    if (!attachment.blobDataUrl && !attachment.storageRef) {
      items.push(issue('attachment_missing_blob', 'info', 'attachments', attachment.id, attachment.workspaceId, 'Attachment file blob not present', `${attachment.fileName} has metadata but no local blob payload.`))
    }
  })
}

function checkTemplates(data: LocalFirstData, items: DataIntegrityIssue[]) {
  const workspaceNames = data.workspaces.map((workspace) => normalize(workspace.name)).filter(Boolean)
  data.templates.forEach((template) => {
    const text = normalize(JSON.stringify(template))
    if (!template.noCustomerData || workspaceNames.some((name) => text.includes(name))) {
      items.push(issue('template_customer_data', 'warning', 'templates', template.id, undefined, 'Template may contain customer data', `${template.name} should remain global and customer-neutral.`))
    }
  })
}

function checkDocuments(data: LocalFirstData, targets: Record<string, RelationTarget>, items: DataIntegrityIssue[]) {
  const allObjectIds = new Set(Object.values(targets).flatMap((target) => [...target.ids]))
  data.documents.forEach((document) => {
    document.relatedObjectIds.forEach((id) => {
      if (!allObjectIds.has(id)) {
        items.push(issue('document_missing_source', 'warning', 'documents', document.id, document.workspaceId, 'Document references missing source object', `${document.title} references ${id}.`))
      }
    })
  })
  data.documentVersions.forEach((version) => {
    const document = data.documents.find((item) => item.id === version.documentId)
    if (!document) {
      items.push(issue('document_version_missing_document', 'warning', 'documentVersions', version.id, version.workspaceId, 'Document version points to missing document', `Version ${version.versionNumber} points to document ${version.documentId}.`))
    } else if (document.workspaceId !== version.workspaceId) {
      items.push(issue('cross_workspace_relation', 'critical', 'documentVersions', version.id, version.workspaceId, 'Cross-workspace document version', `Version ${version.versionNumber} points outside workspace.`))
    }
  })
}

function checkRackRelations(data: LocalFirstData, targets: Record<string, RelationTarget>, items: DataIntegrityIssue[]) {
  data.racks.forEach((rack) => {
    checkOne(rack, 'siteId', rack.siteId, targets.sites, 'racks', items)
    checkOne(rack, 'locationId', rack.locationId, targets.locations, 'racks', items)
  })
  data.rackUnits.forEach((unit) => {
    checkOne(unit, 'rackId', unit.rackId, targets.racks, 'rackUnits', items)
    checkOne(unit, 'linkedAssetId', unit.linkedAssetId, targets.assets, 'rackUnits', items)
  })
}

function checkCommandSnippetRelations(data: LocalFirstData, targets: Record<string, RelationTarget>, items: DataIntegrityIssue[]) {
  data.commandSnippets.forEach((snippet) => {
    snippet.relatedProcedureIds.forEach((id) => checkOne(snippet, 'relatedProcedureIds', id, targets.procedures, 'commandSnippets', items))
    snippet.relatedServiceIds.forEach((id) => checkOne(snippet, 'relatedServiceIds', id, targets.services, 'commandSnippets', items))
  })
}

function checkOne(
  source: Asset | NetworkObject | { id: string; workspaceId?: string },
  field: string,
  targetId: string | undefined,
  target: RelationTarget,
  collection: EntityCollection,
  items: DataIntegrityIssue[],
) {
  if (!targetId) return
  if (!target.ids.has(targetId)) {
    items.push(issue('broken_relation', 'critical', collection, source.id, source.workspaceId, 'Broken relation', `${collection}/${source.id} field ${field} points to missing ${target.collection}/${targetId}.`))
    return
  }
  const targetWorkspaceId = target.workspaceById.get(targetId)
  if (source.workspaceId && targetWorkspaceId && source.workspaceId !== targetWorkspaceId) {
    items.push(issue('cross_workspace_relation', 'critical', collection, source.id, source.workspaceId, 'Cross-workspace relation', `${collection}/${source.id} field ${field} points outside workspace.`))
  }
  if (target.archivedById.has(targetId)) {
    items.push(issue('archived_reference', 'warning', collection, source.id, source.workspaceId, 'Active record references archived object', `${collection}/${source.id} field ${field} points to archived ${target.collection}/${targetId}.`))
  }
}

function buildRelationTargets(data: LocalFirstData): Record<string, RelationTarget> {
  return Object.fromEntries(collections(data).map(([collection, records]) => [
    collection,
    {
      collection,
      ids: new Set(records.map((record) => record.id)),
      workspaceById: new Map(records.map((record) => [record.id, record.workspaceId])),
      archivedById: new Set(records.filter((record) => record.archivedAt).map((record) => record.id)),
    },
  ]))
}

function collections(data: LocalFirstData): [EntityCollection, Array<{ id: string; workspaceId?: string; archivedAt?: string }>][] {
  return [
    ['workspaces', data.workspaces.map((workspace) => ({ ...workspace, workspaceId: workspace.id }))],
    ['sites', data.sites],
    ['locations', data.locations],
    ['users', data.users],
    ['assets', data.assets],
    ['services', data.services],
    ['procedures', data.procedures],
    ['procedureRuns', data.procedureRuns],
    ['commandSnippets', data.commandSnippets],
    ['knownIssues', data.knownIssues],
    ['vendors', data.vendors],
    ['licenses', data.licenses],
    ['contracts', data.contracts],
    ['networkObjects', data.networkObjects],
    ['racks', data.racks],
    ['rackUnits', data.rackUnits],
    ['captureNotes', data.captureNotes],
    ['attachments', data.attachments],
    ['documents', data.documents],
    ['documentVersions', data.documentVersions],
    ['packExports', data.packExports],
    ['tags', data.tags],
    ['savedViews', data.savedViews],
    ['templates', data.templates],
    ['auditEvents', data.auditEvents],
  ]
}

function issue(code: IntegrityIssueCode, severity: IntegritySeverity, collection: DataIntegrityIssue['collection'], entityId: string, workspaceId: string | undefined, title: string, detail: string): DataIntegrityIssue {
  return {
    id: `${code}-${collection}-${entityId}-${detail}`,
    code,
    severity,
    collection,
    entityId,
    workspaceId,
    title,
    detail,
  }
}

function normalize(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}
