import type { Asset, Attachment, Contract, Document, DocumentVersion, KnownIssue, License, NetworkObject, PackExport, Procedure, ProcedureRun, ReviewMetadata, SavedView, Service, Site, Tag, User, Vendor, Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { attachmentCategoryLabel } from './attachments'
import { dataUrlToBytes, loadAttachmentBlobDataUrl } from './attachmentBlobStore'
import { isActiveCaptureStatus } from './capture'
import type { DocumentationPackBinaryFile, DocumentationPackFile, DocumentationPackIncludeSettings, DocumentationPackOptions } from './documentationPackTypes'
import { leftOutSections } from './documentationPackSections'
import { bullets, documented, linkedNames, nameOf, reviewLines, table } from './markdownFormat'
import { networkCounts, networkGapLines, networkObjectList } from './networkMarkdown'
import { procedureStepsMarkdown } from './procedures'
import { buildContractDocumentStatus, buildRenewalItems, contractTypeLabel, licenseTypeLabel, vendorTypeLabel } from './vendors'
import { formatAttachmentSize } from './workspaceFormatting'
import type { MissingInformationItem } from './workspaceTypes'

/** What a pack may print: data without the switched-off sections and the gaps that belong to its scope. */
export type PackContext = {
  data: LocalFirstData
  workspace: Workspace
  include: DocumentationPackIncludeSettings
  gaps: MissingInformationItem[]
}
type Line = string | false

const field = (label: string, value: unknown, empty?: string) => `- ${label}: ${documented(value, empty)}`
const review = ({ include }: PackContext, item: ReviewMetadata & { updatedAt?: string }): Line => include.includeReviewLifecycle && reviewLines(item)

function records<T>(items: T[], title: (item: T) => string, lines: (item: T) => Line[], empty: string) {
  return items.map((item) => [`## ${title(item)}`, ...lines(item).filter(Boolean)].join('\n')).join('\n\n') || `- ${empty}`
}

export function markdownHeader(title: string, { workspace, include }: PackContext, scope: string, generatedAt: string) {
  const leftOut = leftOutSections(include)
  return [
    `# ${title}`,
    '',
    `Workspace: ${workspace.name}`,
    `Scope: ${scope}`,
    `Generated at: ${generatedAt}`,
    'Data source: local-first browser data',
    'Included: current workspace data only',
    'Excluded: all other workspaces',
    ...(leftOut.length ? [`Left out by the pack template: ${leftOut.join(', ')}`] : []),
    '',
  ].join('\n')
}

export function workspaceSummary(context: PackContext) {
  const { data, include, workspace } = context
  return [
    `Support level: ${workspace.supportLevel}`,
    `Documentation quality: ${workspace.qualityScore}%`,
    `Sites: ${data.sites.length}`,
    `Users: ${data.users.length}`,
    include.includeAssets && `Assets: ${data.assets.length}`,
    include.includeServices && `Services: ${data.services.length}`,
    review(context, workspace),
    '\n',
    `Attention summary: ${documented(workspace.attentionSummary, 'None documented.')}`,
  ].filter(Boolean).join('\n')
}

export const siteList = (context: PackContext, sites: Site[]) => records(sites, (site) => site.name, (site) => [
  field('Type', site.type),
  field('Tags', linkedNames(site.tagIds, context.data.tags, 'None')),
  field('Address', site.address),
  field('Primary contact', site.primaryContact),
  review(context, site),
  field('Notes', site.notes, 'No notes documented.'),
  '\n### Locations',
  bullets(context.data.locations.filter((location) => location.siteId === site.id).map((location) =>
    `${location.name} (${location.type || 'type missing'})${location.floor ? ` - floor ${location.floor}` : ''}${location.room ? ` - room ${location.room}` : ''}${location.notes ? ` - ${location.notes}` : ''}`), 'No locations documented.'),
], 'No sites documented.')

export const userList = (context: PackContext, users: User[]) => records(users, (user) => user.displayName, (user) => [
  field('Username', user.username),
  field('Email', user.email),
  field('Department', user.department),
  field('Role', user.role),
  field('Location', nameOf(context.data.locations, user.locationId)),
  review(context, user),
  context.include.includeAssets && field('Assets', linkedNames(user.assetIds, context.data.assets)),
  context.include.includeServices && field('Services', linkedNames(user.serviceIds, context.data.services)),
  field('Access notes', user.accessNotes),
  field('Support notes', user.supportNotes),
], 'No users documented.')

export function assetList(context: PackContext, assets: Asset[]) {
  const { data, include } = context
  return records(assets, (asset) => asset.name, (asset) => [
    field('Type', asset.assetType),
    field('Tags', linkedNames(asset.tagIds, data.tags, 'None')),
    field('Brand/model', `${asset.brand} ${asset.model}`),
    field('Site', nameOf(data.sites, asset.siteId)),
    field('Location', nameOf(data.locations, asset.locationId)),
    field('Status', asset.status.replaceAll('_', ' ')),
    field('Assigned user', nameOf(data.users, asset.assignedUserId), 'Not assigned'),
    field('IP address', asset.ipAddress),
    field('MAC address', asset.macAddress),
    field('Asset tag', asset.assetTag),
    field('Serial number', asset.serialNumber),
    review(context, asset),
    include.includeServices && field('Services', linkedNames(asset.serviceIds, data.services)),
    field('Procedures', linkedNames(asset.procedureIds, data.procedures)),
    include.includeKnownIssues && field('Known issues', linkedNames(asset.knownIssueIds, data.knownIssues)),
    include.includeMissingInfo && field('Missing fields', asset.missingFields.join(', '), 'None'),
    field('Notes', asset.notes, 'No notes documented.'),
  ], 'No assets documented.')
}

export function serviceList(context: PackContext, services: Service[]) {
  const { data, include } = context
  return records(services, (service) => service.name, (service) => [
    field('Purpose', service.purpose),
    field('Tags', linkedNames(service.tagIds, data.tags, 'None')),
    field('Criticality', service.criticality),
    field('Owner', service.owner),
    review(context, service),
    field('Dependencies', service.dependencies.join(', '), 'None documented'),
    include.includeAssets && field('Assets', linkedNames(service.assetIds, data.assets)),
    field('Procedures', linkedNames(service.procedureIds, data.procedures)),
    include.includeKnownIssues && field('Known issues', linkedNames(service.knownIssueIds, data.knownIssues)),
    serviceEscalationLines(service),
    field('Notes', service.notes, 'No notes documented.'),
  ], 'No services documented.')
}

export const serviceEscalationLines = (service: Service) => [
  field('Escalation owner', service.escalationOwner),
  field('Escalation email', service.escalationEmail),
  field('Escalation phone', service.escalationPhone),
  field('Escalation hours', service.escalationHours),
  field('Escalation', service.escalation),
].join('\n')

export const procedureList = (context: PackContext, procedures: Procedure[]) => records(procedures, (procedure) => procedure.title, (procedure) => [
  field('Category', procedure.category),
  field('Tags', linkedNames(procedure.tagIds, context.data.tags, 'None')),
  field('Purpose', procedure.purpose),
  field('When to use', procedure.whenToUse),
  review(context, procedure),
  field('Requirements', procedure.requirements.join(', '), 'None documented'),
  `\n### Steps\n${procedureStepsMarkdown(procedure)}\n`,
  field('Verification', procedure.verification),
  field('Escalation', procedure.escalation),
], 'No procedures documented.')

export function issueList(context: PackContext, issues: KnownIssue[]) {
  const { data, include } = context
  const complete = include.includeAssets && include.includeServices && include.includeNetwork
  const targets = [...data.assets, ...data.services, ...data.procedures, ...data.locations, ...data.networkObjects]
  return records(issues, (issue) => issue.title, (issue) => [
    field('Status', issue.status.replaceAll('_', ' ')),
    (complete || issue.linkedObjectIds.length > 0) && field('Linked objects', linkedNames(issue.linkedObjectIds, targets)),
    review(context, issue),
    field('Symptoms', issue.symptoms),
    field('Impact', issue.impact),
    field('Workaround', issue.workaround),
    field('Permanent fix', issue.permanentFix),
    field('Last observed', issue.lastObserved),
  ], 'No known issues documented.')
}

const costLines = (item: { costEstimate?: number; currency?: string; billingCycle?: string; costCenter?: string; budgetOwner?: string }) => [
  field('Cost estimate', item.costEstimate !== undefined ? `${item.currency || 'Currency not set'} ${item.costEstimate}` : ''),
  field('Billing cycle', item.billingCycle),
  field('Cost center', item.costCenter),
  field('Budget owner', item.budgetOwner),
]

const coverageLines = ({ data, include }: PackContext, item: { linkedAssetIds: string[]; linkedServiceIds: string[] }): Line[] => [
  include.includeAssets && field('Linked assets', linkedNames(item.linkedAssetIds, data.assets)),
  include.includeServices && field('Linked services', linkedNames(item.linkedServiceIds, data.services)),
]

export const vendorList = (context: PackContext, vendors: Vendor[]) => records(vendors, (vendor) => vendor.name, (vendor) => [
  field('Type', vendorTypeLabel(vendor.vendorType)),
  field('Website', vendor.website),
  field('Support URL', vendor.supportUrl),
  field('Support email', vendor.supportEmail),
  field('Support phone', vendor.supportPhone),
  field('Support contact', vendor.supportContactName),
  field('Support role', vendor.supportContactRole),
  field('Support hours', vendor.supportHours),
  field('Escalation path', vendor.escalationPath),
  field('Account reference', vendor.accountReference),
  field('Credential location reference', vendor.credentialLocation),
  ...costLines(vendor),
  review(context, vendor),
  ...coverageLines(context, vendor),
  field('Contracts', linkedNames(vendor.linkedContractIds, context.data.contracts)),
  field('Notes', vendor.notes, 'No notes documented.'),
], 'No vendors documented.')

export const licenseList = (context: PackContext, licenses: License[]) => records(licenses, (license) => license.name, (license) => [
  field('Product', license.productName),
  field('Type', licenseTypeLabel(license.licenseType)),
  field('Vendor', nameOf(context.data.vendors, license.vendorId), 'Not linked'),
  field('Seats', license.seatCount || 'Not seat based'),
  field('Renewal date', license.renewalDate, 'Not scheduled'),
  field('Expiry date', license.expiryDate),
  field('Portal URL', license.portalUrl),
  field('License location reference', license.licenseLocation),
  ...costLines(license),
  field('Cost notes', license.costNotes),
  review(context, license),
  field('Assigned users', linkedNames(license.assignedUserIds, context.data.users)),
  ...coverageLines(context, license),
  field('Notes', license.notes, 'No notes documented. Do not store license keys in InfraBinder.'),
], 'No licenses documented.')

export const contractList = (context: PackContext, contracts: Contract[]) => records(contracts, (contract) => contract.name, (contract) => {
  const status = buildContractDocumentStatus(contract, context.data)
  return [
    field('Type', contractTypeLabel(contract.contractType)),
    field('Vendor', nameOf(context.data.vendors, contract.vendorId), 'Not linked'),
    field('Start date', contract.startDate),
    field('End date', contract.endDate),
    field('Renewal date', contract.renewalDate, 'Not scheduled'),
    field('Support level', contract.supportLevel),
    field('Escalation contact', contract.escalationContactName),
    field('Escalation email', contract.escalationContactEmail),
    field('Escalation phone', contract.escalationContactPhone),
    field('Escalation window', contract.escalationWindow),
    field('Escalation instructions', contract.escalationInstructions),
    context.include.includeAttachmentsMetadata && field('Document status', status.label),
    context.include.includeAttachmentsMetadata && field('Document files', status.fileNames.join(', '), 'None linked'),
    ...costLines(contract),
    review(context, contract),
    field('SLA notes', contract.slaNotes),
    field('Contact notes', contract.contactNotes),
    ...coverageLines(context, contract),
    field('Notes', contract.notes, 'No notes documented.'),
  ]
}, 'No contracts documented.')

export function renewalList({ data, include, workspace }: PackContext) {
  const renewals = buildRenewalItems(data, workspace.id)
  const attachmentStatus = (id: string) => {
    const contract = data.contracts.find((item) => item.id === id)
    return contract ? buildContractDocumentStatus(contract, data).label : 'n/a'
  }
  return [
    table(['Type', 'Name', 'Vendor', 'Renewal status', 'Date', 'Days until', 'Source', ...(include.includeAttachmentsMetadata ? ['Attachment status'] : [])], renewals.map((item) =>
      [item.objectType, item.objectName, item.vendorName, item.label, item.date || 'Not scheduled', item.daysUntil ?? 'n/a', item.sourceDateField, ...(include.includeAttachmentsMetadata ? [attachmentStatus(item.objectId)] : [])]), 'No renewals documented.'),
    '',
    '## Renewal status',
    bullets(renewals.map((item) => `${item.objectName}: ${item.label}${item.date ? ` (${item.date})` : ''}`), 'No renewals documented.'),
  ].join('\n')
}

export const packNetworkList = ({ data, include }: Pick<PackContext, 'data' | 'include'>, items: NetworkObject[]) =>
  networkObjectList(data, items, '##', include.includeReviewLifecycle ? 'extended' : 'standard', include)

export function networkOverviewList({ data, include, gaps, workspace }: PackContext) {
  const networkGaps = gaps.filter((item) => item.objectType === 'Network')
  return [
    networkCounts(data, workspace.id, include.includeMissingInfo ? networkGaps : undefined),
    ...(include.includeMissingInfo ? ['', '## Missing Network Information', networkGapLines(networkGaps)] : []),
    '',
    '## Network Objects',
    packNetworkList({ data, include }, data.networkObjects),
  ].join('\n')
}

export const missingList = ({ gaps }: PackContext) =>
  bullets(gaps.map((item) => `[${item.severity}] ${item.objectType} ${item.objectName}: ${item.field}. Impact: ${item.impact} Suggested action: ${item.suggestedAction}`), 'No missing information documented.')

export function missingSummary({ gaps }: PackContext) {
  const count = (severity: MissingInformationItem['severity']) => gaps.filter((item) => item.severity === severity).length
  return `Critical: ${count('critical')}\nImportant: ${count('important')}\nLow: ${count('low')}\nTotal: ${gaps.length}`
}

export const missingFor = ({ gaps }: PackContext, type: MissingInformationItem['objectType']) =>
  bullets(gaps.filter((item) => item.objectType === type).map((item) => `${item.objectName}: ${item.field} (${item.severity})`), `No ${type.toLowerCase()} missing information.`)

export function handoverNotes({ data, include, gaps }: PackContext, evidence = false) {
  const openCaptures = data.captureNotes.filter((note) => isActiveCaptureStatus(note.status))
  return [
    '## Handover summary',
    include.includeAssets && `- Assets in scope: ${data.assets.length}`,
    include.includeServices && `- Services in scope: ${data.services.length}`,
    `- Procedures in scope: ${data.procedures.length}`,
    include.includeKnownIssues && `- Known issues in scope: ${data.knownIssues.length}`,
    include.includeMissingInfo && `- Missing information items: ${gaps.length}`,
    `- Open capture notes: ${openCaptures.length}`,
    '\n## Recommended handover flow',
    include.includeServices && '- Review critical services and related assets.',
    include.includeKnownIssues && '- Confirm unresolved known issues and available workarounds.',
    include.includeMissingInfo && '- Close or defer missing information items before external handover.',
    '- Process open capture notes into records.',
    ...(evidence ? [
      include.includeVendorsLicensesContracts && `\n## Vendors, Licenses and Contracts\n${supplierLines(data)}`,
      include.includeNetwork && `\n## Network\n${bullets(data.networkObjects.map((item) => `${item.name} (${item.networkType.replaceAll('_', ' ')})${item.ipAddress ? ` - ${item.ipAddress}` : ''}`), 'No network records linked.')}`,
      include.includeAttachmentsMetadata && `\n## Attachments / Evidence\n${bullets(data.attachments.map((item) => `${item.fileName}: ${item.description || 'No description documented.'}`), 'No evidence attached yet.')}`,
    ] : []),
    '\n## Open Capture Notes / Unprocessed Knowledge',
    bullets(openCaptures.map((note) => `${note.title ? `${note.title}: ` : ''}${note.rawText}`), 'No open capture notes.'),
  ].filter(Boolean).join('\n')
}

export const supplierLines = (data: LocalFirstData) => bullets([
  ...data.vendors.map((item) => `Vendor ${item.name}: ${[item.supportEmail, item.supportPhone].filter(Boolean).join(', ') || 'support contact missing'}`),
  ...data.contracts.map((item) => `Contract ${item.name}: ${contractTypeLabel(item.contractType)}, ends ${item.endDate || 'not documented'}, support level ${documented(item.supportLevel, 'not documented')}`),
  ...data.licenses.map((item) => `License ${item.name}: ${licenseTypeLabel(item.licenseType)}, renewal ${item.renewalDate || item.expiryDate || 'not scheduled'}`),
], 'No vendors, licenses or contracts linked.')

export function attachmentList(data: LocalFirstData, attachments: Attachment[]) {
  const targets = [...data.workspaces, ...data.sites, ...data.locations, ...data.assets, ...data.users, ...data.services, ...data.procedures, ...data.knownIssues, ...data.captureNotes, ...data.documents, ...data.vendors, ...data.licenses, ...data.contracts, ...data.networkObjects, ...data.racks]
  return records(attachments, (attachment) => attachment.fileName, (attachment) => [
    field('Category', attachmentCategoryLabel(attachment.category)),
    field('Linked object', `${attachment.linkedObjectType} ${nameOf(targets, attachment.linkedObjectId)}`),
    field('Description', attachment.description, 'No description documented.'),
    field('File size', formatAttachmentSize(attachment.fileSize)),
    field('Stored in ZIP', attachment.blobDataUrl || attachment.storageRef ? 'yes, when local blob data is available under /attachments/' : 'metadata only; local blob data unavailable'),
  ], 'No evidence attached yet.')
}

const attachmentFile = (attachment: Attachment, dataUrl?: string): DocumentationPackBinaryFile[] => {
  const bytes = dataUrl ? dataUrlToBytes(dataUrl) : undefined
  return bytes ? [{ name: `attachments/${safeAttachmentFileName(attachment.id)}_${safeAttachmentFileName(attachment.fileName)}`, bytes }] : []
}

export const buildAttachmentFiles = (attachments: Attachment[]) => attachments.flatMap((attachment) => attachmentFile(attachment, attachment.blobDataUrl))

export async function buildStoredAttachmentFiles(attachments: Attachment[]) {
  const files: DocumentationPackBinaryFile[] = []
  for (const attachment of attachments) {
    files.push(...attachmentFile(attachment, await loadAttachmentBlobDataUrl(attachment).catch(() => undefined)))
  }
  return files
}

export function getScopeLabel(data: LocalFirstData, workspace: Workspace, options: DocumentationPackOptions) {
  if (options.packType === 'site-handover') return `Site: ${nameOf(data.sites, options.siteId) || 'Unselected site'} (${workspace.name})`
  if (options.packType === 'service-runbook') return `Service: ${nameOf(data.services, options.serviceId) || 'Unselected service'} (${workspace.name})`
  if (options.packType === 'missing-information') return `Missing information: ${workspace.name}`
  return `Full workspace: ${workspace.name}`
}

export function md(name: string, content: string): DocumentationPackFile {
  return { name, content, type: 'markdown' }
}

export function savedDocumentsList(documents: Document[], versions: DocumentVersion[]) {
  return bullets(documents.map((document) => {
    const own = versions.filter((version) => version.documentId === document.id).sort((left, right) => right.versionNumber - left.versionNumber)
    return [
      `${document.title} (${document.documentType}, ${document.scopeType}) - generated ${document.generatedAt}`,
      `  - Status: ${document.status ?? 'generated'}`,
      `  - Versions: ${own.length || 1}`,
      `  - Current version: v${own[0]?.versionNumber ?? 1}`,
      `  - Last version saved: ${own[0]?.createdAt ?? document.updatedAt ?? document.generatedAt}`,
    ].join('\n')
  }), 'No saved document previews yet.')
}

export const packHistoryList = (packExports: PackExport[]) =>
  bullets(packExports.map((item) => `${item.title} (${item.packType}) - ${item.fileNames.length} files - generated ${item.generatedAt}`), 'No pack exports recorded yet.')

export const tagOverviewList = (tags: Tag[]) => records(tags, (tag) => tag.name, (tag) => [
  field('Variant', tag.variant ?? tag.color ?? 'default'),
  field('Description', tag.description, 'No description documented.'),
], 'No tags documented.')

export const savedViewOverviewList = (savedViews: SavedView[], tags: Tag[]) => records(savedViews, (view) => view.name, (view) => [
  field('Description', view.description, 'No description documented.'),
  field('Query', view.filters.query, 'Any'),
  field('Object types', view.filters.objectTypes?.join(', '), 'Any'),
  field('Tags', linkedNames(view.filters.tagIds, tags, 'None')),
  field('Archived filter', view.filters.archived, 'active'),
  field('Sort', view.sort, 'default'),
], 'No saved views documented.')

export function procedureRunList(runs: ProcedureRun[]) {
  const newestFirst = [...runs].sort((left, right) => Date.parse(right.startedAt) - Date.parse(left.startedAt))
  return records(newestFirst, (run) => run.procedureTitle, (run) => {
    const count = (status: string) => run.steps.filter((step) => step.status === status).length
    return [
      field('Status', run.status.replaceAll('_', ' ')),
      field('Started', run.startedAt),
      field('Completed', run.completedAt, 'Not completed'),
      field('Step summary', `${count('done')} done, ${count('pending')} pending, ${count('skipped')} skipped, ${count('failed')} failed`),
      field('Verification', run.verificationNotes, 'No verification notes captured.'),
    ]
  }, 'No procedure runs captured yet.')
}

export function safeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

export function safeAttachmentFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'attachment'
}
