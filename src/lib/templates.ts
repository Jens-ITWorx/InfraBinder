import type { Asset, KnownIssue, NetworkObject, Procedure, Service, Template, TemplateContent, TemplateType, Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { initialTemplates } from '../data/mockData'
import { customTemplateContent, reviewPolicyTypes } from './customTemplateContent'
import { appendAuditEvent, setReviewInterval, type ReviewableEntity } from './lifecycle'
import { newRecordId } from './recordIds'
import { containsSecretValue } from './secretPatterns'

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
    assets: Asset[]
    services: Service[]
    procedures: Procedure[]
    knownIssues: KnownIssue[]
    networkObjects: NetworkObject[]
  }
  /** How many records received a review interval from a review policy. */
  reviewIntervalsSet: number
  warnings: string[]
}

export type DocumentationPackTemplateSettings = NonNullable<TemplateContent['documentationPack']>

const customerLike = /\b(ACME|Nova|CarePlus|workspaceId|LP-MAG-02)\b/i

export function validateTemplateDraft(draft: Partial<Template>): TemplateValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!draft.name?.trim()) errors.push('Template name is required.')
  if (!draft.templateType) errors.push('Template type is required.')
  if (!draft.category?.trim()) errors.push('Template category is required.')
  if (draft.noCustomerData !== true) errors.push('Templates must be marked as no-customer-data.')

  if (draft.templateType && !contentFor(draft.templateType, draft.content)) errors.push('This template has no content for its type.')

  const texts = [draft.name, draft.description, draft.category, draft.tags, draft.content]
  if (containsSecretValue(textValues(texts).join('\n')) || customerLike.test(JSON.stringify(texts))) {
    warnings.push('Remove secret-like or customer-specific wording from template text.')
  }

  return { errors, warnings }
}

function contentFor(templateType: TemplateType, content: TemplateContent = {}) {
  return {
    workspace_starter: content.starter,
    service: content.service,
    procedure: content.procedure,
    asset_type: content.assetType,
    known_issue: content.knownIssue,
    markdown_document: content.markdownDocument,
    documentation_pack: content.documentationPack,
    review_policy: content.reviewPolicy,
  }[templateType]
}

const textValues = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(textValues) : []

export function duplicateTemplate(template: Template, now = new Date().toISOString()): Template {
  return {
    ...template,
    id: newRecordId('tpl', 'copy'),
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
    ]
  }
  if (template.templateType === 'service' && template.content.service) return [`Service: ${template.content.service.name}`]
  if (template.templateType === 'procedure' && template.content.procedure) return [`Procedure: ${template.content.procedure.title}`]
  if (template.templateType === 'known_issue' && template.content.knownIssue) return [`Known issue: ${template.content.knownIssue.title}`]
  if (template.templateType === 'markdown_document') return ['A document in the Document Generator']
  if (template.templateType === 'documentation_pack') return ['A documentation pack in the Pack Builder']
  if (template.templateType === 'review_policy' && template.content.reviewPolicy) return [`Review intervals in days: ${Object.entries(template.content.reviewPolicy).map(([type, days]) => `${type} ${days}`).join(', ')}`]
  if (template.templateType === 'asset_type' && template.content.assetType) return [`Asset: New ${template.content.assetType.assetType}`]
  return ['No workspace objects will be created.']
}

/** Tells the user what applying a template really did. */
export function describeTemplateResult({ created, reviewIntervalsSet, warnings }: Pick<TemplateApplyResult, 'created' | 'reviewIntervalsSet' | 'warnings'>, workspaceName: string) {
  const names = [
    ...created.assets.map((item) => `asset "${item.name}"`),
    ...created.services.map((item) => `service "${item.name}"`),
    ...created.procedures.map((item) => `procedure "${item.title}"`),
    ...created.knownIssues.map((item) => `known issue "${item.title}"`),
    ...created.networkObjects.map((item) => `network object "${item.name}"`),
  ]
  if (names.length) return [`Created in ${workspaceName}: ${names.join(', ')}`, ...warnings].join('. ')
  if (reviewIntervalsSet) return `Review interval set on ${reviewIntervalsSet} records in ${workspaceName}`
  return ['Nothing was created.', ...warnings].join(' ')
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
    assets: [...data.assets],
    services: [...data.services],
    procedures: [...data.procedures],
    knownIssues: [...data.knownIssues],
    networkObjects: [...data.networkObjects],
  }

  applyContent(next, template.content, workspaceId, now, created, warnings)
  const reviewIntervalsSet = template.content.reviewPolicy ? applyReviewPolicy(next, template.content.reviewPolicy, workspaceId, now) : 0
  const changed = reviewIntervalsSet > 0 || Object.values(created).some((items) => items.length)
  if (!changed) {
    if (!warnings.length) warnings.push(`Template "${template.name}" does not create workspace objects.`)
    return { data, created, reviewIntervalsSet, warnings }
  }
  next.auditEvents = appendAuditEvent(data.auditEvents, { workspaceId, entityType: 'Template', entityId: template.id, action: 'create', summary: `Template ${template.name} applied to ${workspace.name}` }, now)
  return { data: next, created, reviewIntervalsSet, warnings }
}

export function createWorkspaceFromStarterTemplate(data: LocalFirstData, templateId: string, workspaceName: string, now = new Date().toISOString()): TemplateApplyResult & { workspace: Workspace } {
  const template = data.templates.find((item) => item.id === templateId && item.templateType === 'workspace_starter' && !item.archivedAt)
  if (!template?.content.starter) throw new Error('Workspace starter template not found')
  const name = workspaceName.trim()
  if (!name) throw new Error('Workspace name is required')

  const workspace: Workspace = {
    id: newRecordId('ws', 'template'),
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
  }
  const created = emptyCreated()
  const warnings: string[] = []
  applyContent(next, template.content, workspace.id, now, created, warnings)
  next.auditEvents = appendAuditEvent(data.auditEvents, { workspaceId: workspace.id, entityType: 'Workspace', entityId: workspace.id, action: 'create', summary: `Workspace ${workspace.name} created from template ${template.name}` }, now)
  return { data: next, created, reviewIntervalsSet: 0, warnings, workspace }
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
  const content = customTemplateContent(input.templateType, name, input.category.trim(), input.body)
  return {
    id: newRecordId('tpl', 'custom'),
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
    if (validation.errors.length || validation.warnings.length || customerLike.test(JSON.stringify(template))) {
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
      ? appendAuditEvent(data.auditEvents, { workspaceId: data.workspaces[0]?.id ?? 'global', entityType: 'Template', entityId: 'template-import', action: 'import', summary: `${imported.length} templates imported` }, now)
      : data.auditEvents,
  }
  return { data: next, imported, rejected, warnings }
}

function applyContent(next: LocalFirstData, content: TemplateContent, workspaceId: string, now: string, created: TemplateApplyResult['created'], warnings: string[]) {
  if (content.assetType) addAsset(next, content.assetType, workspaceId, now, created)
  if (content.service) addService(next, content.service, workspaceId, now, created, warnings)
  if (content.procedure) addProcedure(next, content.procedure, workspaceId, now, created, warnings)
  if (content.knownIssue) addKnownIssue(next, content.knownIssue, workspaceId, now, created, warnings)
  if (content.starter) {
    const { services, procedures, networkObjects, reviewDefaults } = content.starter
    services.forEach((service) => addService(next, service, workspaceId, now, created, warnings, reviewDefaults.service))
    procedures.forEach((procedure) => addProcedure(next, procedure, workspaceId, now, created, warnings, reviewDefaults.procedure))
    networkObjects.forEach((networkObject) => addNetworkObject(next, networkObject, workspaceId, now, created, reviewDefaults.network))
  }
}

function applyReviewPolicy(next: LocalFirstData, policy: NonNullable<TemplateContent['reviewPolicy']>, workspaceId: string, now: string) {
  let changed = 0
  const withInterval = <T extends ReviewableEntity>(items: T[], days: number) => items.map((item) => {
    if ((item.workspaceId ?? item.id) !== workspaceId || item.archivedAt) return item
    changed += 1
    // Planning a review does not change the documentation, so an earlier review stays valid.
    return { ...setReviewInterval(item, days, now), updatedAt: item.updatedAt }
  })
  for (const type of reviewPolicyTypes) {
    const days = policy[type]
    if (!days) continue
    if (type === 'workspace') next.workspaces = withInterval(next.workspaces, days)
    if (type === 'asset') next.assets = withInterval(next.assets, days)
    if (type === 'service') next.services = withInterval(next.services, days)
    if (type === 'procedure') next.procedures = withInterval(next.procedures, days)
    if (type === 'network') next.networkObjects = withInterval(next.networkObjects, days)
  }
  return changed
}

function addAsset(next: LocalFirstData, template: NonNullable<TemplateContent['assetType']>, workspaceId: string, now: string, created: TemplateApplyResult['created']) {
  const taken = new Set(next.assets.filter((item) => item.workspaceId === workspaceId && !item.archivedAt).map((item) => item.name))
  const base = `New ${template.assetType}`
  let name = base
  for (let number = 2; taken.has(name); number += 1) name = `${base} ${number}`
  // Field names in built-in templates are written like serialNumber.
  const readable = (value: string) => /\s/.test(value) ? value : value.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  const asset: Asset = {
    id: newRecordId('ast', workspaceId),
    workspaceId,
    siteId: '',
    locationId: '',
    name,
    assetType: template.assetType,
    brand: '',
    model: '',
    serialNumber: '',
    assetTag: '',
    status: 'stock',
    ipAddress: '',
    macAddress: '',
    serviceIds: [],
    procedureIds: [],
    knownIssueIds: [],
    notes: [
      template.defaultFields.length ? `To document: ${template.defaultFields.map(readable).join(', ')}.` : '',
      template.suggestedRelations.length ? `To link: ${template.suggestedRelations.map(readable).join(', ')}.` : '',
    ].filter(Boolean).join('\n'),
    qualityScore: 0,
    missingFields: [],
    reviewStatus: 'needs_review',
    reviewIntervalDays: 90,
    createdAt: now,
    updatedAt: now,
  }
  next.assets.unshift(asset)
  created.assets.push(asset)
}

function addService(next: LocalFirstData, template: NonNullable<TemplateContent['service']>, workspaceId: string, now: string, created: TemplateApplyResult['created'], warnings: string[], reviewIntervalDays = 60) {
  if (next.services.some((service) => service.workspaceId === workspaceId && !service.archivedAt && service.name.toLowerCase() === template.name.toLowerCase())) {
    warnings.push(`Service "${template.name}" already exists in this workspace.`)
    return
  }
  const service: Service = {
    id: newRecordId('srv', workspaceId),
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
    reviewIntervalDays,
    createdAt: now,
    updatedAt: now,
  }
  next.services.unshift(service)
  created.services.push(service)
}

function addProcedure(next: LocalFirstData, template: NonNullable<TemplateContent['procedure']>, workspaceId: string, now: string, created: TemplateApplyResult['created'], warnings: string[], reviewIntervalDays = 90) {
  if (next.procedures.some((procedure) => procedure.workspaceId === workspaceId && !procedure.archivedAt && procedure.title.toLowerCase() === template.title.toLowerCase())) {
    warnings.push(`Procedure "${template.title}" already exists in this workspace.`)
    return
  }
  const procedure: Procedure = {
    id: newRecordId('proc', workspaceId),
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
    reviewIntervalDays,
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
    id: newRecordId('ki', workspaceId),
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

function addNetworkObject(next: LocalFirstData, template: NonNullable<TemplateContent['starter']>['networkObjects'][number], workspaceId: string, now: string, created: TemplateApplyResult['created'], reviewIntervalDays = 60) {
  const item: NetworkObject = {
    id: newRecordId('net', workspaceId),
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
    reviewIntervalDays,
    createdAt: now,
    updatedAt: now,
  }
  next.networkObjects.unshift(item)
  created.networkObjects.push(item)
}

function emptyCreated(): TemplateApplyResult['created'] {
  return { assets: [], services: [], procedures: [], knownIssues: [], networkObjects: [] }
}
