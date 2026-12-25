import type { Asset, Contract, KnownIssue, License, Location, Procedure, Service, Site, User, Vendor, Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { validateIp } from './networkAddress'
import { syncPlainProcedureSteps } from './procedures'
import { containsSecretValue } from './secretPatterns'

export interface FormValidationResult<T> {
  value: T
  errors: Record<string, string>
  warnings: Record<string, string>
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/

/** Links to archived records stay, so that restoring one brings its links back. */
export function filterWorkspaceRelationIds<T extends { id: string; workspaceId: string }>(
  ids: string[] = [],
  items: T[],
  workspaceId: string,
) {
  return ids.filter((id) => items.some((item) => item.id === id && item.workspaceId === workspaceId))
}

export function validateWorkspaceDraft(draft: Partial<Workspace>): FormValidationResult<Partial<Workspace>> {
  const errors: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'Workspace name is required.'
  addSecretErrors(errors, {
    description: draft.description,
    attentionSummary: draft.attentionSummary,
    supportLevel: draft.supportLevel,
  })
  return { value: draft, errors, warnings: {} }
}

export function validateSiteDraft(draft: Partial<Site>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<Site>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'Site name is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  addSecretErrors(errors, {
    name: draft.name,
    type: draft.type,
    address: draft.address,
    primaryContact: draft.primaryContact,
    notes: draft.notes,
  })
  if (draft.name?.trim() && duplicate(data.sites, workspaceId, draft.id, 'name', draft.name)) {
    warnings.name = 'Site name already exists in this workspace.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      assetIds: filterWorkspaceRelationIds(draft.assetIds, data.assets, workspaceId),
      serviceIds: filterWorkspaceRelationIds(draft.serviceIds, data.services, workspaceId),
    },
    errors,
    warnings,
  }
}

export function validateLocationDraft(draft: Partial<Location>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<Location>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'Location name is required.'
  const siteIsScoped = data.sites.some((site) => site.id === draft.siteId && site.workspaceId === workspaceId && !site.archivedAt)
  if (!siteIsScoped) errors.siteId = 'Site must belong to the active workspace.'
  addSecretErrors(errors, {
    name: draft.name,
    type: draft.type,
    floor: draft.floor,
    room: draft.room,
    notes: draft.notes,
  })
  if (draft.name?.trim() && duplicateLocation(data.locations, workspaceId, draft.siteId, draft.id, draft.name)) {
    warnings.name = 'Location name already exists for this site.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      assetIds: filterWorkspaceRelationIds(draft.assetIds, data.assets, workspaceId),
      serviceIds: filterWorkspaceRelationIds(draft.serviceIds, data.services, workspaceId),
      knownIssueIds: filterWorkspaceRelationIds(draft.knownIssueIds, data.knownIssues, workspaceId),
      procedureIds: filterWorkspaceRelationIds(draft.procedureIds, data.procedures, workspaceId),
    },
    errors,
    warnings,
  }
}

export function validateAssetDraft(draft: Partial<Asset>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<Asset>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'Asset name is required.'
  if (draft.ipAddress?.trim() && draft.ipAddress !== 'N/A' && !validateIp(draft.ipAddress)) {
    errors.ipAddress = 'Enter a valid IP address.'
  }
  addSecretErrors(errors, {
    name: draft.name,
    assetType: draft.assetType,
    brand: draft.brand,
    model: draft.model,
    notes: draft.notes,
  })
  if (draft.assetTag?.trim() && duplicate(data.assets, workspaceId, draft.id, 'assetTag', draft.assetTag)) {
    warnings.assetTag = 'Asset tag already exists in this workspace.'
  }
  if (draft.serialNumber?.trim() && duplicate(data.assets, workspaceId, draft.id, 'serialNumber', draft.serialNumber)) {
    warnings.serialNumber = 'Serial number already exists in this workspace.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      serviceIds: filterWorkspaceRelationIds(draft.serviceIds, data.services, workspaceId),
      procedureIds: filterWorkspaceRelationIds(draft.procedureIds, data.procedures, workspaceId),
      knownIssueIds: filterWorkspaceRelationIds(draft.knownIssueIds, data.knownIssues, workspaceId),
    },
    errors,
    warnings,
  }
}

export function validateUserDraft(draft: Partial<User>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<User>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.displayName?.trim()) errors.displayName = 'Display name is required.'
  if (draft.email?.trim() && !emailPattern.test(draft.email.trim())) errors.email = 'Enter a valid email address.'
  addSecretErrors(errors, {
    displayName: draft.displayName,
    username: draft.username,
    department: draft.department,
    role: draft.role,
    accessNotes: draft.accessNotes,
    supportNotes: draft.supportNotes,
  })
  if (draft.username?.trim() && duplicate(data.users, workspaceId, draft.id, 'username', draft.username)) {
    warnings.username = 'Username already exists in this workspace.'
  }
  if (draft.email?.trim() && duplicate(data.users, workspaceId, draft.id, 'email', draft.email)) {
    warnings.email = 'Email already exists in this workspace.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      assetIds: filterWorkspaceRelationIds(draft.assetIds, data.assets, workspaceId),
      serviceIds: filterWorkspaceRelationIds(draft.serviceIds, data.services, workspaceId),
    },
    errors,
    warnings,
  }
}

export function validateServiceDraft(draft: Partial<Service>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<Service>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'Service name is required.'
  if (draft.escalationEmail?.trim() && !emailPattern.test(draft.escalationEmail.trim())) errors.escalationEmail = 'Enter a valid email address.'
  addSecretErrors(errors, {
    name: draft.name,
    purpose: draft.purpose,
    owner: draft.owner,
    escalation: draft.escalation,
    escalationOwner: draft.escalationOwner,
    escalationEmail: draft.escalationEmail,
    escalationPhone: draft.escalationPhone,
    escalationHours: draft.escalationHours,
    notes: draft.notes,
    dependencies: draft.dependencies,
  })
  if (draft.name?.trim() && duplicate(data.services, workspaceId, draft.id, 'name', draft.name)) {
    warnings.name = 'Service name already exists in this workspace.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      assetIds: filterWorkspaceRelationIds(draft.assetIds, data.assets, workspaceId),
      procedureIds: filterWorkspaceRelationIds(draft.procedureIds, data.procedures, workspaceId),
      knownIssueIds: filterWorkspaceRelationIds(draft.knownIssueIds, data.knownIssues, workspaceId),
      ...normalizedServiceEscalationMetadata(draft),
    },
    errors,
    warnings,
  }
}

export function validateProcedureDraft(draft: Partial<Procedure>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<Procedure>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.title?.trim()) errors.title = 'Procedure title is required.'
  addSecretErrors(errors, {
    title: draft.title,
    category: draft.category,
    purpose: draft.purpose,
    whenToUse: draft.whenToUse,
    requirements: draft.requirements,
    steps: draft.steps,
    structuredSteps: draft.structuredSteps?.flatMap((step) => [step.text, step.notes ?? '']),
    verification: draft.verification,
    escalation: draft.escalation,
  })
  if (draft.title?.trim() && duplicate(data.procedures, workspaceId, draft.id, 'title', draft.title)) {
    warnings.title = 'Procedure title already exists in this workspace.'
  }
  return {
    value: {
      ...syncPlainProcedureSteps({
        ...draft,
        id: draft.id ?? 'procedure-draft',
        workspaceId: draft.workspaceId ?? workspaceId,
        title: draft.title ?? '',
        category: draft.category ?? '',
        purpose: draft.purpose ?? '',
        whenToUse: draft.whenToUse ?? '',
        requirements: draft.requirements ?? [],
        steps: draft.steps ?? [],
        verification: draft.verification ?? '',
        escalation: draft.escalation ?? '',
        relatedAssetIds: draft.relatedAssetIds ?? [],
        relatedServiceIds: draft.relatedServiceIds ?? [],
        qualityScore: draft.qualityScore ?? 0,
        missingFields: draft.missingFields ?? [],
      } as Procedure),
      workspaceId,
      relatedAssetIds: filterWorkspaceRelationIds(draft.relatedAssetIds, data.assets, workspaceId),
      relatedServiceIds: filterWorkspaceRelationIds(draft.relatedServiceIds, data.services, workspaceId),
    },
    errors,
    warnings,
  }
}

export function validateKnownIssueDraft(draft: Partial<KnownIssue>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<KnownIssue>> {
  const errors: Record<string, string> = {}
  if (!draft.title?.trim()) errors.title = 'Known issue title is required.'
  addSecretErrors(errors, {
    title: draft.title,
    symptoms: draft.symptoms,
    impact: draft.impact,
    workaround: draft.workaround,
    permanentFix: draft.permanentFix,
  })
  const linkedObjects = [...data.assets, ...data.services, ...data.procedures, ...data.locations, ...data.networkObjects]
  return {
    value: {
      ...draft,
      workspaceId,
      linkedObjectIds: filterWorkspaceRelationIds(draft.linkedObjectIds, linkedObjects, workspaceId),
      procedureIds: filterWorkspaceRelationIds(draft.procedureIds, data.procedures, workspaceId),
    },
    errors,
    warnings: {},
  }
}

export function validateVendorDraft(draft: Partial<Vendor>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<Vendor>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'Vendor name is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (draft.website?.trim() && !isValidHttpUrl(draft.website)) errors.website = 'Enter a valid URL.'
  if (draft.supportUrl?.trim() && !isValidHttpUrl(draft.supportUrl)) errors.supportUrl = 'Enter a valid URL.'
  if (draft.supportEmail?.trim() && !emailPattern.test(draft.supportEmail.trim())) errors.supportEmail = 'Enter a valid email address.'
  addSecretErrors(errors, {
    name: draft.name,
    website: draft.website,
    supportUrl: draft.supportUrl,
    supportEmail: draft.supportEmail,
    supportPhone: draft.supportPhone,
    supportContactName: draft.supportContactName,
    supportContactRole: draft.supportContactRole,
    supportHours: draft.supportHours,
    escalationPath: draft.escalationPath,
    accountReference: draft.accountReference,
    credentialLocation: draft.credentialLocation,
    currency: draft.currency,
    billingCycle: draft.billingCycle,
    costCenter: draft.costCenter,
    budgetOwner: draft.budgetOwner,
    notes: draft.notes,
  })
  normalizeCostMetadata(errors, draft)
  if (draft.name?.trim() && duplicate(data.vendors, workspaceId, draft.id, 'name', draft.name)) {
    warnings.name = 'Vendor name already exists in this workspace.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      linkedAssetIds: filterWorkspaceRelationIds(draft.linkedAssetIds, data.assets, workspaceId),
      linkedServiceIds: filterWorkspaceRelationIds(draft.linkedServiceIds, data.services, workspaceId),
      linkedContractIds: filterWorkspaceRelationIds(draft.linkedContractIds, data.contracts, workspaceId),
      ...normalizedCostMetadata(draft),
      ...normalizedVendorSupportMetadata(draft),
    },
    errors,
    warnings,
  }
}

export function validateLicenseDraft(draft: Partial<License>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<License>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'License name is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (draft.portalUrl?.trim() && !isValidHttpUrl(draft.portalUrl)) errors.portalUrl = 'Enter a valid URL.'
  validateDateField(errors, 'renewalDate', draft.renewalDate)
  validateDateField(errors, 'expiryDate', draft.expiryDate)
  if (!(Number(draft.seatCount ?? 0) >= 0)) errors.seatCount = 'Enter zero or more seats.'
  addSecretErrors(errors, {
    name: draft.name,
    productName: draft.productName,
    costNotes: draft.costNotes,
    currency: draft.currency,
    billingCycle: draft.billingCycle,
    costCenter: draft.costCenter,
    budgetOwner: draft.budgetOwner,
    portalUrl: draft.portalUrl,
    licenseLocation: draft.licenseLocation,
    notes: draft.notes,
  })
  normalizeCostMetadata(errors, draft)
  if (draft.name?.trim() && duplicate(data.licenses, workspaceId, draft.id, 'name', draft.name)) {
    warnings.name = 'License name already exists in this workspace.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      seatCount: Number(draft.seatCount ?? 0),
      vendorId: data.vendors.some((vendor) => vendor.id === draft.vendorId && vendor.workspaceId === workspaceId) ? draft.vendorId : '',
      assignedUserIds: filterWorkspaceRelationIds(draft.assignedUserIds, data.users, workspaceId),
      linkedAssetIds: filterWorkspaceRelationIds(draft.linkedAssetIds, data.assets, workspaceId),
      linkedServiceIds: filterWorkspaceRelationIds(draft.linkedServiceIds, data.services, workspaceId),
      ...normalizedCostMetadata(draft),
    },
    errors,
    warnings,
  }
}

export function validateContractDraft(draft: Partial<Contract>, data: LocalFirstData, workspaceId: string): FormValidationResult<Partial<Contract>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.name?.trim()) errors.name = 'Contract name is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  if (draft.escalationContactEmail?.trim() && !emailPattern.test(draft.escalationContactEmail.trim())) errors.escalationContactEmail = 'Enter a valid email address.'
  validateDateField(errors, 'startDate', draft.startDate)
  validateDateField(errors, 'endDate', draft.endDate)
  validateDateField(errors, 'renewalDate', draft.renewalDate)
  if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) errors.endDate ??= 'The end date is before the start date.'
  addSecretErrors(errors, {
    name: draft.name,
    supportLevel: draft.supportLevel,
    slaNotes: draft.slaNotes,
    contactNotes: draft.contactNotes,
    escalationContactName: draft.escalationContactName,
    escalationContactEmail: draft.escalationContactEmail,
    escalationContactPhone: draft.escalationContactPhone,
    escalationWindow: draft.escalationWindow,
    escalationInstructions: draft.escalationInstructions,
    currency: draft.currency,
    billingCycle: draft.billingCycle,
    costCenter: draft.costCenter,
    budgetOwner: draft.budgetOwner,
    notes: draft.notes,
  })
  normalizeCostMetadata(errors, draft)
  if (draft.name?.trim() && duplicate(data.contracts, workspaceId, draft.id, 'name', draft.name)) {
    warnings.name = 'Contract name already exists in this workspace.'
  }
  return {
    value: {
      ...draft,
      workspaceId,
      vendorId: data.vendors.some((vendor) => vendor.id === draft.vendorId && vendor.workspaceId === workspaceId) ? draft.vendorId : '',
      documentAttachmentIds: filterWorkspaceRelationIds(draft.documentAttachmentIds, data.attachments, workspaceId),
      linkedAssetIds: filterWorkspaceRelationIds(draft.linkedAssetIds, data.assets, workspaceId),
      linkedServiceIds: filterWorkspaceRelationIds(draft.linkedServiceIds, data.services, workspaceId),
      ...normalizedCostMetadata(draft),
      ...normalizedContractEscalationMetadata(draft),
    },
    errors,
    warnings,
  }
}

export function hasValidationErrors(result: FormValidationResult<unknown>) {
  return Object.keys(result.errors).length > 0
}

/** A warning must have been on screen once before the record is stored with it. */
export function mayStore(result: FormValidationResult<unknown>, shown: FormValidationResult<unknown> | undefined) {
  if (hasValidationErrors(result)) return false
  return !Object.keys(result.warnings).length || JSON.stringify(shown?.warnings) === JSON.stringify(result.warnings)
}

function addSecretErrors(errors: Record<string, string>, fields: Record<string, unknown>) {
  Object.entries(fields).forEach(([field, value]) => {
    const values = Array.isArray(value) ? value : [value]
    if (values.some(containsSecretValue)) {
      errors[field] = 'This looks like a password, key or other secret value. Keep it in your password manager and refer to it here.'
    }
  })
}

function isValidHttpUrl(value: string | undefined) {
  try {
    const url = new URL(value?.trim() ?? '')
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function validateDateField(errors: Record<string, string>, field: string, value: string | undefined) {
  if (!value?.trim()) return
  if (!datePattern.test(value.trim()) || Number.isNaN(Date.parse(value.trim()))) {
    errors[field] = 'Enter a valid date.'
  }
}

function normalizeCostMetadata(errors: Record<string, string>, draft: { costEstimate?: number | string }) {
  if (draft.costEstimate === undefined || draft.costEstimate === '') return
  const value = Number(draft.costEstimate)
  if (!Number.isFinite(value) || value < 0) {
    errors.costEstimate = 'Enter a valid cost estimate.'
  }
}

function normalizedCostMetadata(draft: { costEstimate?: number | string; currency?: string; billingCycle?: string; costCenter?: string; budgetOwner?: string }) {
  const parsedCostEstimate = draft.costEstimate === undefined || draft.costEstimate === '' ? undefined : Number(draft.costEstimate)
  return {
    costEstimate: Number.isFinite(parsedCostEstimate) ? parsedCostEstimate : undefined,
    currency: draft.currency?.trim().toUpperCase() || '',
    billingCycle: draft.billingCycle?.trim() || '',
    costCenter: draft.costCenter?.trim() || '',
    budgetOwner: draft.budgetOwner?.trim() || '',
  }
}

function normalizedVendorSupportMetadata(draft: { supportContactName?: string; supportContactRole?: string; supportHours?: string; escalationPath?: string }) {
  return {
    supportContactName: draft.supportContactName?.trim() || '',
    supportContactRole: draft.supportContactRole?.trim() || '',
    supportHours: draft.supportHours?.trim() || '',
    escalationPath: draft.escalationPath?.trim() || '',
  }
}

function normalizedContractEscalationMetadata(draft: { escalationContactName?: string; escalationContactEmail?: string; escalationContactPhone?: string; escalationWindow?: string; escalationInstructions?: string }) {
  return {
    escalationContactName: draft.escalationContactName?.trim() || '',
    escalationContactEmail: draft.escalationContactEmail?.trim() || '',
    escalationContactPhone: draft.escalationContactPhone?.trim() || '',
    escalationWindow: draft.escalationWindow?.trim() || '',
    escalationInstructions: draft.escalationInstructions?.trim() || '',
  }
}

function normalizedServiceEscalationMetadata(draft: { escalationOwner?: string; escalationEmail?: string; escalationPhone?: string; escalationHours?: string }) {
  return {
    escalationOwner: draft.escalationOwner?.trim() || '',
    escalationEmail: draft.escalationEmail?.trim() || '',
    escalationPhone: draft.escalationPhone?.trim() || '',
    escalationHours: draft.escalationHours?.trim() || '',
  }
}

function duplicate<T extends { id: string; workspaceId: string; archivedAt?: string }>(
  items: T[],
  workspaceId: string,
  currentId: string | undefined,
  field: keyof T,
  value: unknown,
) {
  const normalized = normalizeCompareValue(value)
  return items.some((item) =>
    item.workspaceId === workspaceId
    && item.id !== currentId
    && !item.archivedAt
    && normalizeCompareValue(item[field]) === normalized,
  )
}

function normalizeCompareValue(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}

function duplicateLocation(
  locations: Location[],
  workspaceId: string,
  siteId: string | undefined,
  currentId: string | undefined,
  name: string,
) {
  const normalized = normalizeCompareValue(name)
  return locations.some((location) =>
    location.workspaceId === workspaceId
    && location.siteId === siteId
    && location.id !== currentId
    && !location.archivedAt
    && normalizeCompareValue(location.name) === normalized,
  )
}
