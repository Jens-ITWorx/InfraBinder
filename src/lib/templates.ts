import type { AuditEvent, KnownIssue, NetworkObject, Procedure, Service, Template, TemplateContent, TemplateType, Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { initialTemplates } from '../data/mockData'

export const templateTabs: { type: TemplateType; label: string }[] = [
  { type: 'workspace_starter', label: 'Workspace Starters' },
  { type: 'service', label: 'Services' },
  { type: 'procedure', label: 'Procedures' },
  { type: 'asset_type', label: 'Assets' },
  { type: 'known_issue', label: 'Known Issues' },
  { type: 'markdown_document', label: 'Markdown Documents' },
  { type: 'documentation_pack', label: 'Document Packs' },
  { type: 'review_policy', label: 'Review Policies' },
]

export type TemplateValidationResult = {
  errors: string[]
  warnings: string[]
}

export type TemplateApplyResult = {
  data: LocalFirstData
  created: {
    services: Service[]
    procedures: Procedure[]
    knownIssues: KnownIssue[]
    networkObjects: NetworkObject[]
  }
  warnings: string[]
}

export type DocumentationPackTemplateSettings = NonNullable<TemplateContent['documentationPack']>

const secretLike = /\b(password|secret|token|api\s*key|apikey|private\s*key|bearer)\b/i
const customerLike = /\b(ACME|Nova|CarePlus|workspaceId|LP-MAG-02)\b/i

export function validateTemplateDraft(draft: Partial<Template>): TemplateValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!draft.name?.trim()) errors.push('Template name is required.')
  if (!draft.templateType) errors.push('Template type is required.')
  if (!draft.category?.trim()) errors.push('Template category is required.')
  if (draft.noCustomerData !== true) errors.push('Templates must be marked as no-customer-data.')

  const text = JSON.stringify({
    name: draft.name,
    description: draft.description,
    category: draft.category,
    tags: draft.tags,
    content: draft.content,
  })
  if (secretLike.test(text) || customerLike.test(text)) {
    warnings.push('Remove secret-like or customer-specific wording from template text.')
  }

  return { errors, warnings }
}

export function duplicateTemplate(template: Template, now = new Date().toISOString()): Template {
  return {
    ...template,
    id: `${template.id}-copy-${compactTimestamp(now)}`,
    name: `${template.name} copy`,
    isBuiltIn: false,
    archivedAt: undefined,
    createdAt: now,
    updatedAt: now,
    noCustomerData: true,
  }
}

export async function resetBuiltInTemplates(templates: Template[]) {
  const custom = templates.filter((template) => !template.isBuiltIn)
  return [...initialTemplates, ...custom]
}

export function filterTemplates(templates: Template[], templateType: TemplateType, query: string) {
  const q = query.trim().toLowerCase()
  return templates
    .filter((template) => template.templateType === templateType && !template.archivedAt)
    .filter((template) =>
      !q
      || [template.name, template.description, template.category, template.version, template.tags.join(' ')].some((value) => value.toLowerCase().includes(q)),
    )
}

export function previewTemplateApplication(template: Template) {
  if (template.templateType === 'workspace_starter' && template.content.starter) {
    return [
      `${template.content.starter.services.length} services`,
      `${template.content.starter.procedures.length} procedures`,
      `${template.content.starter.networkObjects.length} network objects`,
      'review defaults',
      'documentation pack settings',
    ]
  }
  if (template.templateType === 'service' && template.content.service) return [`Service: ${template.content.service.name}`]
  if (template.templateType === 'procedure' && template.content.procedure) return [`Procedure: ${template.content.procedure.title}`]
  if (template.templateType === 'known_issue' && template.content.knownIssue) return [`Known issue: ${template.content.knownIssue.title}`]
  if (template.templateType === 'markdown_document' && template.content.markdownDocument) return [`Markdown document template with ${template.content.markdownDocument.supportedScopes.join(', ')} scope`]
  if (template.templateType === 'documentation_pack') return ['Documentation pack include settings']
  if (template.templateType === 'review_policy') return ['Review policy defaults']
  if (template.templateType === 'asset_type' && template.content.assetType) return [`Asset type baseline: ${template.content.assetType.assetType}`]
  return ['No workspace objects will be created.']
}

export function applyTemplateToWorkspace(data: LocalFirstData, templateId: string, workspaceId: string, now = new Date().toISOString()): TemplateApplyResult {
  const template = data.templates.find((item) => item.id === templateId && !item.archivedAt)
  const workspace = data.workspaces.find((item) => item.id === workspaceId && !item.archivedAt)
  if (!template) throw new Error('Template not found')
  if (!workspace) throw new Error('Workspace not found')

  const created = emptyCreated()
  const warnings: string[] = []
  const next: LocalFirstData = {
    ...data,
    services: [...data.services],
    procedures: [...data.procedures],
    knownIssues: [...data.knownIssues],
    networkObjects: [...data.networkObjects],
    auditEvents: [...data.auditEvents],
  }

  applyContent(next, template.content, workspaceId, now, created, warnings, template.name)
  next.auditEvents.push(auditEvent(workspaceId, 'Template', template.id, 'create', `Template ${template.name} applied to ${workspace.name}`, now))
  return { data: next, created, warnings }
}

export function createWorkspaceFromStarterTemplate(data: LocalFirstData, templateId: string, workspaceName: string, now = new Date().toISOString()): TemplateApplyResult & { workspace: Workspace } {
  const template = data.templates.find((item) => item.id === templateId && item.templateType === 'workspace_starter' && !item.archivedAt)
  if (!template?.content.starter) throw new Error('Workspace starter template not found')
  const name = workspaceName.trim()
  if (!name) throw new Error('Workspace name is required')

  const workspace: Workspace = {
    id: uniqueId('ws', name, now),
    name,
    type: 'customer',
    description: template.content.starter.starterDescription,
    supportLevel: 'To define',
    qualityScore: 50,
    attentionSummary: 'Starter workspace created from a global template. Review and complete customer-specific documentation.',
    reviewStatus: 'needs_review',
    reviewIntervalDays: template.content.starter.reviewDefaults.workspace ?? 90,
    createdAt: now,
    updatedAt: now,
  }
  const next: LocalFirstData = {
    ...data,
    workspaces: [workspace, ...data.workspaces],
    services: [...data.services],
    procedures: [...data.procedures],
    knownIssues: [...data.knownIssues],
    networkObjects: [...data.networkObjects],
    auditEvents: [...data.auditEvents],
  }
  const created = emptyCreated()
  const warnings: string[] = []
  applyContent(next, template.content, workspace.id, now, created, warnings, template.name)
  next.auditEvents.push(auditEvent(workspace.id, 'Workspace', workspace.id, 'create', `Workspace ${workspace.name} created from template ${template.name}`, now))
  return { data: next, created, warnings, workspace }
}

export function buildCustomTemplate(input: {
  templateType: TemplateType
  name: string
  description: string
  category: string
  tags: string
  body: string
}, now = new Date().toISOString()): Template {
  const name = input.name.trim()
  const content = customContent(input.templateType, name, input.category.trim(), input.body)
  return {
    id: uniqueId('tpl-custom', name || input.templateType, now),
    templateType: input.templateType,
    name,
    description: input.description.trim(),
    category: input.category.trim() || 'Custom',
    version: '1.0',
    tags: input.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    content,
    createdAt: now,
    updatedAt: now,
    isBuiltIn: false,
    noCustomerData: true,
  }
}

export function applyDocumentationPackTemplate(template: Template | undefined, fallback: DocumentationPackTemplateSettings) {
  if (!template) return { templateId: undefined, settings: fallback, warnings: ['No documentation pack template selected.'] }
  if (template.archivedAt) return { templateId: undefined, settings: fallback, warnings: [`Template "${template.name}" is archived.`] }
  if (template.templateType !== 'documentation_pack' || !template.content.documentationPack) {
    return { templateId: undefined, settings: fallback, warnings: [`Template "${template.name}" is not a documentation pack template.`] }
  }
  return { templateId: template.id, settings: { ...fallback, ...template.content.documentationPack }, warnings: [] }
}

export function importTemplatesJson(data: LocalFirstData, payload: unknown, now = new Date().toISOString()) {
  if (!payload || typeof payload !== 'object') throw new Error('Template import must be a JSON object')
  const candidate = payload as { templates?: unknown[] }
  if (!Array.isArray(candidate.templates)) throw new Error('Template import does not contain templates')

  const imported: Template[] = []
  const rejected: string[] = []
  const warnings: string[] = []
  const existingIds = new Set(data.templates.map((template) => template.id))

  candidate.templates.forEach((item, index) => {
    const template = item as Partial<Template>
    const id = template.id ?? `template-${index}`
    const validation = validateTemplateDraft(template)
    const serialized = JSON.stringify(template)
    if (validation.errors.length || validation.warnings.length || customerLike.test(serialized) || secretLike.test(serialized)) {
      rejected.push(id)
      return
    }
    if (existingIds.has(id)) {
      warnings.push(`Template "${id}" already exists and was skipped.`)
      return
    }
    imported.push({
      id,
      templateType: template.templateType!,
      name: template.name!.trim(),
      description: template.description ?? '',
      category: template.category!.trim(),
      version: template.version ?? '1.0',
      tags: template.tags ?? [],
      content: template.content ?? {},
      createdAt: template.createdAt ?? now,
      updatedAt: now,
      archivedAt: template.archivedAt,
      isBuiltIn: false,
      noCustomerData: true,
    })
    existingIds.add(id)
  })

  const next = {
    ...data,
    templates: [...imported, ...data.templates],
    auditEvents: imported.length
      ? [...data.auditEvents, auditEvent(data.workspaces[0]?.id ?? 'global', 'Template', 'template-import', 'import', `${imported.length} templates imported`, now)]
      : data.auditEvents,
  }
  return { data: next, imported, rejected, warnings }
}

function applyContent(next: LocalFirstData, content: TemplateContent, workspaceId: string, now: string, created: TemplateApplyResult['created'], warnings: string[], sourceName: string) {
  if (content.service) addService(next, content.service, workspaceId, now, created, warnings)
  if (content.procedure) addProcedure(next, content.procedure, workspaceId, now, created, warnings)
  if (content.knownIssue) addKnownIssue(next, content.knownIssue, workspaceId, now, created, warnings)
  if (content.starter) {
    content.starter.services.forEach((service) => addService(next, service, workspaceId, now, created, warnings))
    content.starter.procedures.forEach((procedure) => addProcedure(next, procedure, workspaceId, now, created, warnings))
    content.starter.networkObjects.forEach((networkObject) => addNetworkObject(next, networkObject, workspaceId, now, created))
  }
  if (!created.services.length && !created.procedures.length && !created.knownIssues.length && !created.networkObjects.length && !content.documentationPack && !content.reviewPolicy && !content.assetType) {
    warnings.push(`Template "${sourceName}" does not create workspace objects.`)
  }
}

function addService(next: LocalFirstData, template: NonNullable<TemplateContent['service']>, workspaceId: string, now: string, created: TemplateApplyResult['created'], warnings: string[]) {
  if (next.services.some((service) => service.workspaceId === workspaceId && !service.archivedAt && service.name.toLowerCase() === template.name.toLowerCase())) {
    warnings.push(`Service "${template.name}" already exists in this workspace.`)
    return
  }
  const service: Service = {
    id: uniqueId('srv', template.name, now),
    workspaceId,
    name: template.name,
    purpose: template.purpose,
    criticality: template.criticality ?? 'medium',
    owner: template.owner ?? 'Service owner to assign',
    dependencies: template.dependencies ?? [],
    assetIds: [],
    procedureIds: [],
    knownIssueIds: [],
    escalation: template.escalation ?? '',
    notes: template.notes ?? '',
    qualityScore: 0,
    missingFields: [],
    reviewStatus: 'needs_review',
    reviewIntervalDays: 60,
    createdAt: now,
    updatedAt: now,
  }
  next.services.unshift(service)
  created.services.push(service)
}

function addProcedure(next: LocalFirstData, template: NonNullable<TemplateContent['procedure']>, workspaceId: string, now: string, created: TemplateApplyResult['created'], warnings: string[]) {
  if (next.procedures.some((procedure) => procedure.workspaceId === workspaceId && !procedure.archivedAt && procedure.title.toLowerCase() === template.title.toLowerCase())) {
    warnings.push(`Procedure "${template.title}" already exists in this workspace.`)
    return
  }
  const procedure: Procedure = {
    id: uniqueId('proc', template.title, now),
    workspaceId,
    title: template.title,
    category: template.category,
    purpose: template.purpose,
    whenToUse: template.whenToUse,
    requirements: template.requirements,
    steps: template.steps,
    verification: template.verification,
    escalation: template.escalation,
    relatedAssetIds: [],
    relatedServiceIds: [],
    qualityScore: 0,
    missingFields: [],
    reviewStatus: 'needs_review',
    reviewIntervalDays: 90,
    createdAt: now,
    updatedAt: now,
  }
  next.procedures.unshift(procedure)
  created.procedures.push(procedure)
}

function addKnownIssue(next: LocalFirstData, template: NonNullable<TemplateContent['knownIssue']>, workspaceId: string, now: string, created: TemplateApplyResult['created'], warnings: string[]) {
  if (next.knownIssues.some((issue) => issue.workspaceId === workspaceId && !issue.archivedAt && issue.title.toLowerCase() === template.title.toLowerCase())) {
    warnings.push(`Known issue "${template.title}" already exists in this workspace.`)
    return
  }
  const issue: KnownIssue = {
    id: uniqueId('ki', template.title, now),
    workspaceId,
    title: template.title,
    linkedObjectIds: [],
    symptoms: template.symptoms,
    impact: template.impact,
    workaround: template.workaround,
    permanentFix: template.permanentFix,
    status: template.status ?? 'investigating',
    procedureIds: [],
    lastObserved: now.slice(0, 10),
    reviewStatus: 'needs_review',
    reviewIntervalDays: 90,
    createdAt: now,
    updatedAt: now,
  }
  next.knownIssues.unshift(issue)
  created.knownIssues.push(issue)
}

function addNetworkObject(next: LocalFirstData, template: NonNullable<TemplateContent['starter']>['networkObjects'][number], workspaceId: string, now: string, created: TemplateApplyResult['created']) {
  const item: NetworkObject = {
    id: uniqueId('net', template.name, now),
    workspaceId,
    name: template.name,
    networkType: template.networkType,
    description: template.description,
    status: template.status ?? 'unknown',
    vlanId: template.vlanId,
    cidr: template.cidr,
    linkedAssetIds: [],
    linkedServiceIds: [],
    linkedLocationIds: [],
    linkedVendorIds: [],
    linkedContractIds: [],
    linkedKnownIssueIds: [],
    notes: template.notes ?? '',
    reviewStatus: 'needs_review',
    reviewIntervalDays: 60,
    createdAt: now,
    updatedAt: now,
  }
  next.networkObjects.unshift(item)
  created.networkObjects.push(item)
}

function emptyCreated(): TemplateApplyResult['created'] {
  return { services: [], procedures: [], knownIssues: [], networkObjects: [] }
}

function auditEvent(workspaceId: string, entityType: string, entityId: string, action: AuditEvent['action'], summary: string, now: string): AuditEvent {
  return {
    id: uniqueId('audit', `${entityType}-${entityId}`, now),
    workspaceId,
    entityType,
    entityId,
    action,
    timestamp: now,
    actor: 'local user',
    summary: summary.replace(secretLike, '[redacted]'),
  }
}

function customContent(templateType: TemplateType, name: string, category: string, body: string): TemplateContent {
  const lines = body.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (templateType === 'service') {
    return { service: { name, purpose: body || `Document ${name}.`, criticality: 'medium', owner: 'Service owner to assign', dependencies: [], notes: body } }
  }
  if (templateType === 'known_issue') {
    return { knownIssue: { title: name, symptoms: body || 'Document symptoms after applying.', impact: 'Impact to document.', workaround: 'Workaround to document.', permanentFix: 'Permanent fix to document.', status: 'investigating' } }
  }
  if (templateType === 'procedure') {
    return {
      procedure: {
        title: name,
        category: category || 'Custom Procedure',
        purpose: body || `Document ${name}.`,
        whenToUse: 'Use when this workflow is needed.',
        requirements: ['Scope confirmed'],
        steps: lines.length ? lines : ['Document step one', 'Document verification'],
        verification: 'Confirm the desired outcome and update notes.',
        escalation: 'Escalate to the responsible owner if the procedure fails.',
      },
    }
  }
  if (templateType === 'markdown_document') {
    return {
      markdownDocument: {
        body: body || '# {{workspace.name}} - {{generatedAt}}\n\nDocument the selected object here.',
        supportedScopes: ['asset', 'service', 'procedure', 'location', 'vendor'],
      },
    }
  }
  return {}
}

function uniqueId(prefix: string, value: string, now: string) {
  return `${prefix}-${slug(value)}-${compactTimestamp(now)}`
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 48) || 'template'
}

function compactTimestamp(value: string) {
  return value.replace(/[^0-9]/g, '').slice(0, 14) || String(Date.now())
}
