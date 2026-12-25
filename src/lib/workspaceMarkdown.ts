import type { Asset, AttachmentLinkedObjectType, Contract, KnownIssue, Location, Procedure, ReviewMetadata, Service, Site, Vendor, Workspace } from '../types'
import type { InfraData, LocalFirstData } from '../types/dataContracts'
import { filterAttachmentsForObject } from './attachments'
import { isActiveCaptureStatus } from './capture'
import { documentScopeProblem, documentTypeRules, scopeCollections, type DocumentType } from './documentScopes'
import { attachmentLines, bullets, documented, fieldTable, linkedNames, nameOf, recordName, reviewLines, table } from './markdownFormat'
import { internetTypes, ipAddressRegistryList, networkCounts, networkGapLines, networkObjectList, networkObjectsOfType, networkSummary, patchPanelMappingList, rackLayoutList, subnetVlanUsageList, switchPortMatrixList, switchTypes, vlanTypes, wifiTypes } from './networkMarkdown'
import { procedureStepsMarkdown } from './procedures'
import { buildContractDocumentStatus, buildRenewalItems, contractTypeLabel, licenseTypeLabel, vendorTypeLabel } from './vendors'
import { scopeRecordData, scopeWorkspaceData, type RecordScope } from './workspaceDataScope'
import { assetRackPosition } from './workspaceFormatting'
import { buildMissingInformation } from './workspaceMissingInformation'
import { getWorkspace } from './workspaceSelectors'
import type { DocumentOptions, MissingInformationItem } from './workspaceTypes'

type Context = {
  /** The records in scope; the whole workspace for single-record and workspace documents. */
  data: LocalFirstData
  options: DocumentOptions
  workspace: Workspace
  missing: MissingInformationItem[]
  compact: boolean
  extended: boolean
  generatedAt: string
}

const recordScopes: Partial<Record<DocumentOptions['scope'], RecordScope>> = { site: 'site', location: 'location', service: 'service', asset: 'asset' }

export function buildDocumentMarkdown(source: InfraData, options: DocumentOptions) {
  const workspace = getWorkspace(source, options.workspaceId)
  if (!workspace) return '# Workspace not found'

  const generatedAt = new Date().toISOString()
  const all = scopeWorkspaceData(source, workspace.id)
  const problem = documentScopeProblem(all, options)
  const collection = options.scope === 'full workspace' ? undefined : scopeCollections[options.scope]
  const scopeName = collection ? nameOf(all[collection], options.scopeId) : ''
  const header = [
    `# ${workspace.name} - ${options.documentType}`,
    '',
    `Workspace: ${workspace.name}`,
    `Scope: ${options.scope}${scopeName ? ` / ${scopeName}` : ''}`,
    `Document type: ${options.documentType}`,
    `Detail level: ${options.detailLevel}`,
    `Generated at: ${generatedAt}`,
    '',
    '> This document uses only data from the active InfraBinder workspace.',
  ]
  if (problem) return [...header, ...section('Document not generated', problem)].join('\n')

  const recordScope = recordScopes[options.scope]
  const scoped = recordScope && options.scopeId ? scopeRecordData(all, recordScope, options.scopeId) : undefined
  const gaps = buildMissingInformation(all, workspace.id)
  const context: Context = {
    data: all,
    options,
    workspace,
    missing: scoped ? gaps.filter((item) => scoped.ids.has(item.objectId)) : gaps,
    compact: options.detailLevel === 'compact',
    extended: options.detailLevel === 'extended',
    generatedAt,
  }
  // A fiche describes one record and names everything it links to; the other documents list what is in scope.
  const isFiche = options.documentType === 'asset fiche' || options.documentType === 'service description'
  const body = builders[options.documentType](scoped && !isFiche ? { ...context, data: scoped.data } : context)
  const hasNetwork = documentTypeRules[options.documentType].sections.includes('includeNetworkSummary') && options.includeNetworkSummary
  return [...header, ...body, ...(hasNetwork ? section('Network Summary', networkSummary(scoped?.data ?? all)) : [])].join('\n')
}

const section = (title: string, ...content: string[]) => ['', `## ${title}`, ...content]

const builders: Record<DocumentType, (context: Context) => string[]> = {
  'user fiche': userFiche,
  'asset fiche': assetFiche,
  'service description': serviceDescription,
  'procedure document': procedureDocument,
  'known issues report': knownIssuesReport,
  'missing information report': missingInformationReport,
  'site handover': (context) => placeDocument(context, find(context.data.sites, context), 'site'),
  'location overview': (context) => placeDocument(context, find(context.data.locations, context), 'location'),
  'vendor summary': vendorSummary,
  'license summary': licenseSummary,
  'contract summary': contractSummary,
  'renewal report': renewalReport,
  'support contact report': supportContactReport,
  'workspace vendor/license overview': supplierOverview,
  'network overview': networkOverview,
  'vlan/subnet overview': (context) => networkSection(context, 'VLAN and Subnet Overview', vlanTypes),
  'switch port summary': (context) => [...section('Switch Port Summary', '', ...portTables(context)), ...networkSection(context, 'Switches, Ports and Patch Panels', switchTypes)],
  'wifi/ap overview': (context) => networkSection(context, 'WiFi and Access Point Overview', wifiTypes),
  'firewall/internet summary': (context) => networkSection(context, 'Firewall and Internet Summary', internetTypes),
  'network missing information report': (context) => section('Network Missing Information Report', '', networkGapLines(networkGaps(context), context.compact), ...(context.extended ? ['', ...impactLines(networkGaps(context))] : [])),
  'workspace handover': workspaceHandover,
}

/** The scope was validated before a builder runs, so the record exists. */
const find = <T extends { id: string }>(items: T[], { options }: Context) => items.find((item) => item.id === options.scopeId) as T

const linked = <T extends { id: string }>(items: T[], ids: string[] | undefined, back: (item: T) => boolean = () => false) =>
  items.filter((item) => ids?.includes(item.id) || back(item))

function metadata({ data, options, compact }: Context, entity: ReviewMetadata & { id: string; updatedAt?: string }, type: AttachmentLinkedObjectType) {
  return compact ? [] : [
    ...section('Review Metadata', reviewLines(entity)),
    ...section('Attachments / Evidence', attachmentLines(filterAttachmentsForObject(data, options.workspaceId, type, entity.id))),
  ]
}

function notes({ options }: Context, entries: Array<[string, string | undefined]>, title = 'Support Notes') {
  const filled = entries.filter(([, value]) => value?.trim())
  return options.includeSupportNotes ? section(title, bullets(filled.map(([label, value]) => `${label}: ${value}`), 'No support notes documented.')) : []
}

function issueSection({ options, compact, extended }: Context, issues: KnownIssue[], title = 'Known Issues') {
  return options.includeKnownIssues ? section(title, bullets(issues.map((issue) => [
    `${issue.title}: ${issue.impact}${compact ? '' : ` Workaround: ${documented(issue.workaround)}`}`,
    ...(extended ? [`  - Symptoms: ${documented(issue.symptoms)}`, `  - Permanent fix: ${documented(issue.permanentFix)}`] : []),
  ].join('\n')), 'None recorded')) : []
}

function procedureSection({ options, compact, extended }: Context, procedures: Procedure[], title = 'Procedures') {
  if (!options.includeProcedures) return []
  return [
    ...section(title, bullets(procedures.map((item) => compact ? item.title : `${item.title}: ${item.purpose} Verification: ${documented(item.verification)}`), 'None linked')),
    ...(extended ? procedures.flatMap((item) => ['', `### Steps: ${item.title}`, procedureStepsMarkdown(item)]) : []),
  ]
}

function gapSection({ options, extended }: Context, items: MissingInformationItem[], title = 'Missing Information') {
  return options.includeMissingInfo ? section(title, bullets(items.map((item) => `${item.objectName}: ${item.field}${extended ? ` - ${item.suggestedAction}` : ''}`), 'No missing information.')) : []
}

function fieldGapSection({ options }: Context, fields: string[]) {
  return options.includeMissingInfo ? section('Missing Information Checklist', fields.length
    ? fields.map((field) => `- [ ] ${field} - add before external handover or vendor escalation.`).join('\n')
    : '- [x] No missing fields') : []
}

const assetLine = (asset: Asset, { data, compact, extended, options }: Context) => compact ? asset.name : [
  `${asset.name} (${asset.assetType}) - ${asset.ipAddress || 'no IP address'} - ${asset.status.replaceAll('_', ' ')}`,
  ...(extended ? [
    `  - Location: ${nameOf(data.locations, asset.locationId) || 'Not documented'}`,
    `  - Serial number / asset tag: ${documented(asset.serialNumber)} / ${documented(asset.assetTag)}`,
    ...(options.includeSupportNotes && asset.notes ? [`  - Notes: ${asset.notes}`] : []),
  ] : []),
].join('\n')

const serviceLine = (service: Service, { compact, extended }: Context) => compact ? service.name : [
  `${service.name} (${service.criticality}) - owner ${documented(service.owner, 'not documented')}`,
  ...(extended ? [`  - Purpose: ${documented(service.purpose)}`, `  - Escalation: ${[service.escalationOwner, service.escalationEmail, service.escalationPhone, service.escalation].filter(Boolean).join(', ') || 'Not documented'}`] : []),
].join('\n')

const contractLine = (contract: Contract, { data, extended }: Context) => `${contract.name} (${contractTypeLabel(contract.contractType)}) - ${nameOf(data.vendors, contract.vendorId) || 'no vendor linked'} - ends ${contract.endDate || 'not documented'}${extended ? `\n  - Support level: ${documented(contract.supportLevel)}\n  - Escalation: ${[contract.escalationContactName, contract.escalationContactEmail, contract.escalationContactPhone].filter(Boolean).join(', ') || 'Not documented'}` : ''}`

type Coverage = { linkedAssetIds: string[]; linkedServiceIds: string[] }
function supplierLines(context: Context, covers: (item: Coverage) => boolean) {
  const { contracts, licenses, vendors } = context.data
  return [
    ...contracts.filter(covers).map((item) => `Contract: ${contractLine(item, context)}`),
    ...licenses.filter(covers).map((item) => `License: ${item.name} (${licenseTypeLabel(item.licenseType)})`),
    ...vendors.filter(covers).map((item) => `Vendor: ${item.name} - ${item.supportEmail || item.supportPhone || 'support contact missing'}`),
  ]
}

function assetFiche(context: Context) {
  const { data, options, compact } = context
  const asset = find(data.assets, context)
  const site = nameOf(data.sites, asset.siteId)
  const location = nameOf(data.locations, asset.locationId)
  const services = linked(data.services, asset.serviceIds, (item) => item.assetIds.includes(asset.id))
  const procedures = linked(data.procedures, asset.procedureIds, (item) => item.relatedAssetIds.includes(asset.id))
  const issues = linked(data.knownIssues, asset.knownIssueIds, (item) => item.linkedObjectIds.includes(asset.id))
  const place = [site, location].filter(Boolean).join(', ')
  return [
    ...section(`Asset: ${asset.name}`, '', ...(compact ? [] : [`${asset.name} is documented as a ${asset.assetType.toLowerCase()}${place ? ` in ${place}` : ''}. This fiche is intended for support handover, troubleshooting context and documentation debt follow-up.`, '']), fieldTable([
      ['Type', asset.assetType],
      ['Brand / model', `${asset.brand} ${asset.model}`],
      ['Site', site],
      ['Location', location],
      ['Rack position', assetRackPosition(data, asset.id)],
      ['Status', asset.status.replaceAll('_', ' ')],
      ['Assigned user', documented(nameOf(data.users, asset.assignedUserId), 'Not assigned')],
      ['IP address', asset.ipAddress],
      ['MAC address', asset.macAddress],
      ['Asset tag', asset.assetTag],
      ['Serial number', documented(asset.serialNumber, 'Missing')],
      ['Quality', `${asset.qualityScore}%`],
    ])),
    ...metadata(context, asset, 'asset'),
    ...notes(context, [['Notes', asset.notes]]),
    ...(options.includeRelations ? section('Relationship Overview',
      bullets(services.map((item) => `Service: ${serviceLine(item, context)}`), 'No services linked'),
      bullets(procedures.map((item) => `Procedure: ${item.title}`), 'No procedures linked'),
      bullets(issues.map((item) => `Known issue: ${item.title}`), 'No known issues linked'),
      ...(compact ? [] : [bullets(supplierLines(context, (item) => item.linkedAssetIds.includes(asset.id)), 'No contracts, licenses or vendors linked')])) : []),
    ...issueSection(context, issues),
    ...procedureSection(context, procedures, 'Linked Procedures'),
    ...fieldGapSection(context, asset.missingFields),
  ]
}

function userFiche(context: Context) {
  const { data, options } = context
  const user = find(data.users, context)
  const assets = linked(data.assets, user.assetIds, (item) => item.assignedUserId === user.id)
  const services = linked(data.services, user.serviceIds)
  const licenses = data.licenses.filter((item) => item.assignedUserIds.includes(user.id))
  const issues = data.knownIssues.filter((item) => item.linkedObjectIds.includes(user.id) || assets.some((asset) => asset.knownIssueIds.includes(item.id) || item.linkedObjectIds.includes(asset.id)))
  const procedures = data.procedures.filter((item) => assets.some((asset) => asset.procedureIds.includes(item.id)) || services.some((service) => service.procedureIds.includes(item.id)))
  const site = nameOf(data.sites, user.siteId)
  const location = nameOf(data.locations, user.locationId)
  const gaps = Object.entries({ Email: user.email, Role: user.role, Department: user.department, 'Site or location': site || location, 'Linked assets or services': assets.length || services.length, 'Access notes': user.accessNotes, 'Support notes': user.supportNotes })
  return [
    ...section(`User: ${user.displayName}`, '', fieldTable([
      ['Username', user.username],
      ['Email', user.email],
      ['Role', user.role],
      ['Department', user.department],
      ['Site', site],
      ['Location', location],
      ['Quality', `${user.qualityScore}%`],
    ])),
    ...metadata(context, user, 'user'),
    ...notes(context, [['Access notes', user.accessNotes], ['Support notes', user.supportNotes]]),
    ...(options.includeRelations ? [
      ...section('Devices and Assets', bullets(assets.map((item) => assetLine(item, context)), 'No assets linked')),
      ...section('Services', bullets(services.map((item) => serviceLine(item, context)), 'No services linked')),
      ...section('Licenses', bullets(licenses.map((item) => `${item.name} (${licenseTypeLabel(item.licenseType)})`), 'No licenses assigned')),
    ] : []),
    ...issueSection(context, issues),
    ...procedureSection(context, procedures),
    ...fieldGapSection(context, gaps.filter(([, value]) => !String(value || '').trim()).map(([field]) => field)),
  ]
}

function serviceDescription(context: Context) {
  const { data, options, compact } = context
  const service = find(data.services, context)
  const assets = linked(data.assets, service.assetIds, (item) => item.serviceIds.includes(service.id))
  return [
    ...section(`Service: ${service.name}`, '', documented(service.purpose, 'No purpose documented.'), '', `Criticality: ${service.criticality}`, `Owner: ${documented(service.owner)}`, `Quality: ${service.qualityScore}%`),
    ...metadata(context, service, 'service'),
    ...notes(context, [['Notes', service.notes]]),
    ...section('Dependencies', bullets(service.dependencies, 'No dependencies documented')),
    ...section('Escalation Matrix', fieldTable([
      ['Escalation owner', service.escalationOwner],
      ['Escalation email', service.escalationEmail],
      ['Escalation phone', service.escalationPhone],
      ['Escalation hours', service.escalationHours],
      ['Escalation notes', service.escalation],
    ])),
    ...(options.includeRelations ? [
      ...section('Related Assets', bullets(assets.map((item) => assetLine(item, context)), 'No assets linked')),
      ...(compact ? [] : section('Vendors, Licenses and Contracts', bullets(supplierLines(context, (item) => item.linkedServiceIds.includes(service.id)), 'None linked'))),
    ] : []),
    ...procedureSection(context, linked(data.procedures, service.procedureIds, (item) => item.relatedServiceIds.includes(service.id))),
    ...issueSection(context, linked(data.knownIssues, service.knownIssueIds, (item) => item.linkedObjectIds.includes(service.id))),
    ...fieldGapSection(context, service.missingFields),
  ]
}

function procedureDocument(context: Context) {
  const { data, options, extended } = context
  const procedure = find(data.procedures, context)
  const runs = data.procedureRuns.filter((item) => item.procedureId === procedure.id)
  const commands = data.commandSnippets.filter((item) => item.relatedProcedureIds.includes(procedure.id))
  return [
    ...section(`Procedure: ${procedure.title}`, '', documented(procedure.purpose, 'No purpose documented.')),
    ...metadata(context, procedure, 'procedure'),
    ...section('When to Use', documented(procedure.whenToUse)),
    ...section('Requirements', bullets(procedure.requirements, 'None documented')),
    ...section('Steps', procedureStepsMarkdown(procedure)),
    ...section('Verification', documented(procedure.verification)),
    ...section('Escalation', documented(procedure.escalation)),
    ...(options.includeRelations ? section('Applies To',
      bullets(linked(data.assets, procedure.relatedAssetIds, (item) => item.procedureIds.includes(procedure.id)).map((item) => `Asset: ${item.name}`), 'No assets linked'),
      bullets(linked(data.services, procedure.relatedServiceIds, (item) => item.procedureIds.includes(procedure.id)).map((item) => `Service: ${item.name}`), 'No services linked')) : []),
    ...issueSection(context, data.knownIssues.filter((item) => item.procedureIds.includes(procedure.id) || item.linkedObjectIds.includes(procedure.id))),
    ...fieldGapSection(context, procedure.missingFields),
    ...(extended ? [
      ...section('Command Snippets', commands.map((item) => `### ${item.title}\n${documented(item.description)}\n\n\`\`\`\n${item.command}\n\`\`\``).join('\n\n') || '- No command snippets linked.'),
      ...section('Run History', bullets(runs.map((item) => `${item.startedAt}: ${item.status.replaceAll('_', ' ')} - ${item.verificationNotes || 'no verification notes'}`), 'No runs recorded.')),
    ] : []),
  ]
}

function knownIssuesReport(context: Context) {
  const { data, options, compact, extended } = context
  const issues = options.scope === 'known issue' ? [find(data.knownIssues, context)] : data.knownIssues
  const targets = [...data.assets, ...data.services, ...data.procedures, ...data.locations, ...data.networkObjects]
  const status = (issue: KnownIssue) => issue.status.replaceAll('_', ' ')
  const affects = (issue: KnownIssue) => linkedNames([...new Set([...issue.linkedObjectIds, ...[...data.assets, ...data.services].filter((item) => item.knownIssueIds.includes(issue.id)).map((item) => item.id)])], targets)
  if (compact) {
    return section('Known Issues Report', '', table(['Issue', 'Status', ...(options.includeRelations ? ['Affects'] : []), 'Workaround'], issues.map((issue) =>
      [issue.title, status(issue), ...(options.includeRelations ? [affects(issue)] : []), documented(issue.workaround)]), 'No known issues documented.'))
  }
  return [
    ...section('Known Issues Report', '', `Open: ${issues.filter((issue) => issue.status !== 'resolved').length}`, `Resolved: ${issues.filter((issue) => issue.status === 'resolved').length}`),
    ...(issues.length ? issues.flatMap((issue) => ['', `### ${issue.title}`, bullets([
      `Status: ${status(issue)}`,
      ...(options.includeRelations ? [`Affects: ${affects(issue)}`] : []),
      `Symptoms: ${documented(issue.symptoms)}`,
      `Impact: ${documented(issue.impact)}`,
      `Workaround: ${documented(issue.workaround)}`,
      `Permanent fix: ${documented(issue.permanentFix)}`,
      `Last observed: ${documented(issue.lastObserved)}`,
      ...(options.includeProcedures ? [`Procedures: ${linkedNames(issue.procedureIds, data.procedures)}`] : []),
    ], ''), ...(extended ? [reviewLines(issue)] : [])]) : ['', '- No known issues documented.']),
  ]
}

const impactLines = (items: MissingInformationItem[]) => ['### Impact', bullets([...new Set(items.map((item) => item.impact))], 'None')]

function missingInformationReport({ missing, compact, extended }: Context) {
  const bySeverity = (severity: MissingInformationItem['severity']) => missing.filter((item) => item.severity === severity)
  const line = (item: MissingInformationItem) => `${item.objectType} ${item.objectName}: ${item.field}${compact ? '' : ` - ${item.suggestedAction}`}${extended ? `\n  - Impact: ${item.impact}` : ''}`
  return [
    ...section('Missing Information Report', '', table(['Severity', 'Open items'], [
      ['Critical', bySeverity('critical').length], ['Important', bySeverity('important').length], ['Low', bySeverity('low').length], ['Total', missing.length],
    ])),
    ...section('Critical', bullets(bySeverity('critical').map(line), 'No critical gaps.')),
    ...section('Important', bullets(bySeverity('important').map(line), 'No important gaps.')),
    ...section('Low', bullets(bySeverity('low').map(line), 'No low-priority gaps.')),
  ]
}

function placeDocument(context: Context, place: Site | Location, type: 'site' | 'location') {
  const { data, options, compact, missing } = context
  const site = type === 'site' ? place as Site : undefined
  const location = type === 'location' ? place as Location : undefined
  const describe = (item: Location) => `${item.name} - ${item.type || 'type missing'}${item.floor ? `, floor ${item.floor}` : ''}${item.room ? `, room ${item.room}` : ''}${options.includeSupportNotes && !compact && item.notes ? ` - ${item.notes}` : ''}`
  return [
    ...section(`${site ? 'Site' : 'Location'}: ${place.name}`, '', fieldTable([
      ...(location ? [['Site', nameOf(data.sites, location.siteId)]] as Array<[string, unknown]> : []),
      ['Type', documented(place.type, 'Missing')],
      ...(site ? [['Address', documented(site.address, 'Missing')], ['Primary contact', documented(site.primaryContact, 'Missing')]] as Array<[string, unknown]> : []),
      ...(location ? [['Floor', documented(location.floor, 'Missing')], ['Room', documented(location.room, 'Missing')]] as Array<[string, unknown]> : []),
      ['Quality', `${place.qualityScore ?? 0}%`],
    ])),
    ...metadata(context, place, type),
    ...notes(context, [['Notes', place.notes]]),
    ...(site ? section('Locations', bullets(data.locations.filter((item) => item.siteId === site.id).map(describe), 'No locations documented')) : []),
    ...(options.includeRelations ? [
      ...section('Linked Assets', bullets(data.assets.map((item) => assetLine(item, context)), 'No assets linked')),
      ...section('Linked Services', bullets(data.services.map((item) => serviceLine(item, context)), 'No services linked')),
      ...section('Users', bullets(data.users.map((item) => compact ? item.displayName : `${item.displayName} (${item.role || 'role missing'}) - ${item.email || 'no email'}`), 'No users linked')),
      ...(compact ? [] : section('Vendors, Licenses and Contracts', bullets(supplierLines(context, () => true), 'None linked'))),
    ] : []),
    ...issueSection(context, data.knownIssues),
    ...procedureSection(context, data.procedures),
    ...gapSection(context, missing),
  ]
}

type Costs = { costEstimate?: number; currency?: string; billingCycle?: string; costCenter?: string; budgetOwner?: string }
const costRows = (item: Costs): Array<[string, unknown]> => [
  ['Cost estimate', item.costEstimate !== undefined ? `${item.currency || 'Currency not set'} ${item.costEstimate}` : ''],
  ['Billing cycle', item.billingCycle],
  ['Cost center', item.costCenter],
  ['Budget owner', item.budgetOwner],
]

function supplierDocument(context: Context, record: Coverage & ReviewMetadata & { id: string; updatedAt?: string }, title: string, type: 'vendor' | 'license' | 'contract', fields: Array<[string, unknown]>, noteEntries: Array<[string, string | undefined]>, related: string[] = []) {
  const { data, options, missing } = context
  const assets = linked(data.assets, record.linkedAssetIds)
  const services = linked(data.services, record.linkedServiceIds)
  return [
    ...section(title, '', fieldTable(fields)),
    ...metadata(context, record, type),
    ...notes(context, noteEntries),
    ...(options.includeRelations ? [
      ...section('Linked Assets and Services', bullets(assets.map((item) => assetLine(item, context)), 'No assets linked'), bullets(services.map((item) => serviceLine(item, context)), 'No services linked')),
      ...(related.length ? section('Related Records', bullets(related, '')) : []),
    ] : []),
    ...issueSection(context, data.knownIssues.filter((issue) => issue.linkedObjectIds.some((id) => record.linkedAssetIds.includes(id) || record.linkedServiceIds.includes(id)))),
    ...gapSection(context, missing.filter((item) => item.objectId === record.id)),
  ]
}

const vendorSupportRows = (vendor: Vendor): Array<[string, unknown]> => [
  ['Support contact', vendor.supportContactName],
  ['Support role', vendor.supportContactRole],
  ['Support hours', vendor.supportHours],
  ['Escalation path', vendor.escalationPath],
]

function vendorSummary(context: Context) {
  const { data, compact } = context
  const vendor = find(data.vendors, context)
  return supplierDocument(context, vendor, `Vendor: ${vendor.name}`, 'vendor', [
    ['Type', vendorTypeLabel(vendor.vendorType)],
    ['Website', documented(vendor.website, 'Missing')],
    ['Support URL', documented(vendor.supportUrl, 'Missing')],
    ['Support email', documented(vendor.supportEmail, 'Missing')],
    ['Support phone', documented(vendor.supportPhone, 'Missing')],
    ...vendorSupportRows(vendor),
    ['Account reference', documented(vendor.accountReference, 'Missing')],
    ['Credential location', documented(vendor.credentialLocation, 'Missing reference')],
    ...(compact ? [] : costRows(vendor)),
  ], [['Notes', vendor.notes]], [
    ...data.contracts.filter((item) => item.vendorId === vendor.id || vendor.linkedContractIds.includes(item.id)).map((item) => `Contract: ${contractLine(item, context)}`),
    ...data.licenses.filter((item) => item.vendorId === vendor.id).map((item) => `License: ${item.name} (${licenseTypeLabel(item.licenseType)})`),
  ])
}

function licenseSummary(context: Context) {
  const { data, compact } = context
  const license = find(data.licenses, context)
  return supplierDocument(context, license, `License: ${license.name}`, 'license', [
    ['Product', documented(license.productName, 'Missing')],
    ['Type', licenseTypeLabel(license.licenseType)],
    ['Vendor', documented(nameOf(data.vendors, license.vendorId), 'Missing')],
    ['Seats', license.seatCount || 'Not seat based'],
    ['Renewal date', documented(license.renewalDate, 'Not scheduled')],
    ['Expiry date', license.expiryDate],
    ['Portal', documented(license.portalUrl, 'Missing')],
    ['License location', documented(license.licenseLocation, 'Missing reference')],
    ...(compact ? [] : costRows(license)),
  ], [['Notes', license.notes], ['Cost notes', license.costNotes]], linked(data.users, license.assignedUserIds).map((item) => `Assigned user: ${item.displayName}`))
}

function contractSummary(context: Context) {
  const { data, compact, generatedAt } = context
  const contract = find(data.contracts, context)
  return supplierDocument(context, contract, `Contract: ${contract.name}`, 'contract', [
    ['Type', contractTypeLabel(contract.contractType)],
    ['Vendor', documented(nameOf(data.vendors, contract.vendorId), 'Missing')],
    ['Start', documented(contract.startDate, 'Missing')],
    ['End', documented(contract.endDate, 'Missing')],
    ['Renewal', documented(contract.renewalDate, 'Not scheduled')],
    ['Support level', documented(contract.supportLevel, 'Missing')],
    ['Escalation contact', contract.escalationContactName],
    ['Escalation email', contract.escalationContactEmail],
    ['Escalation phone', contract.escalationContactPhone],
    ['Escalation window', contract.escalationWindow],
    ['Escalation instructions', contract.escalationInstructions],
    ['Document status', buildContractDocumentStatus(contract, data, generatedAt).label],
    ...(compact ? [] : costRows(contract)),
  ], [['SLA notes', contract.slaNotes], ['Contact notes', contract.contactNotes], ['Notes', contract.notes]])
}

function renewalReport(context: Context) {
  const { data, workspace, compact, extended, generatedAt } = context
  const items = buildRenewalItems(data, workspace.id, generatedAt)
  const contract = (id: string) => data.contracts.find((item) => item.id === id)
  const record = (id: string) => contract(id) ?? data.licenses.find((item) => item.id === id)
  const urgent = items.filter((item) => ['expired', 'within_30', 'within_90'].includes(item.state))
  return [
    ...section('Renewal Report', '', table(['Type', 'Name', 'Vendor', 'Renewal status', 'Date', 'Attachment status', ...(extended ? ['Cost', 'Budget owner'] : [])], items.map((item) => {
      const agreement = contract(item.objectId)
      const source = record(item.objectId)
      return [item.objectType, item.objectName, item.vendorName, item.label, item.date || 'Not scheduled', agreement ? buildContractDocumentStatus(agreement, data, generatedAt).label : 'n/a',
        ...(extended ? [source?.costEstimate === undefined ? 'Not documented' : `${source.currency ?? ''} ${source.costEstimate}`, documented(source?.budgetOwner)] : [])]
    }), 'No renewal dates documented yet.')),
    ...(compact ? [] : section('Recommended Next Actions', bullets(urgent.map((item) => `${item.objectName}: ${item.label}. Confirm ownership, renewal scope and commercial contact.`), 'No immediate renewal action required.'))),
    ...notes(context, items.map((item) => [item.objectName, record(item.objectId)?.notes])),
  ]
}

function supportContactReport(context: Context) {
  const { data, compact, extended } = context
  return [
    ...section('Support Contact Report', '', '### Vendor Support Contacts', table(['Vendor', 'Contact', 'Role', 'Hours', 'Email / Phone', 'Escalation path'], data.vendors.map((vendor) =>
      [vendor.name, documented(vendor.supportContactName), documented(vendor.supportContactRole), documented(vendor.supportHours), documented([vendor.supportEmail, vendor.supportPhone].filter(Boolean).join(' / ')), documented(vendor.escalationPath)]), 'No vendor support contacts documented.'),
    '', '### Contract Escalation Contacts', table(['Contract', 'Vendor', 'Contact', 'Email / Phone', 'Window', 'Instructions'], data.contracts.map((contract) =>
      [contract.name, nameOf(data.vendors, contract.vendorId) || 'Not linked', documented(contract.escalationContactName), documented([contract.escalationContactEmail, contract.escalationContactPhone].filter(Boolean).join(' / ')), documented(contract.escalationWindow), documented(contract.escalationInstructions)]), 'No contract escalation contacts documented.'),
    ...(compact ? [] : ['', '### Service Escalation Matrix', table(['Service', 'Criticality', 'Owner', 'Escalation owner', 'Email / Phone', 'Hours'], data.services.map((service) =>
      [service.name, service.criticality, documented(service.owner), documented(service.escalationOwner), documented([service.escalationEmail, service.escalationPhone].filter(Boolean).join(' / ')), documented(service.escalationHours)]), 'No services documented.')]),
    ...(extended ? ['', '### Support References', table(['Vendor', 'Support URL', 'Account reference', 'Credential location'], data.vendors.map((vendor) =>
      [vendor.name, documented(vendor.supportUrl), documented(vendor.accountReference), documented(vendor.credentialLocation)]), 'No vendors documented.')] : [])),
    ...notes(context, data.contracts.map((contract) => [contract.name, contract.contactNotes])),
  ]
}

function supplierOverview(context: Context) {
  const { data, compact, extended } = context
  const extra = (item: Costs) => extended ? `\n  - Cost: ${item.costEstimate === undefined ? 'Not documented' : `${item.currency ?? ''} ${item.costEstimate}`} (${documented(item.billingCycle, 'billing cycle not documented')}), budget owner ${documented(item.budgetOwner, 'not documented')}` : ''
  return [
    ...section('Vendor and License Overview', '', `Vendors: ${data.vendors.length}`, `Licenses: ${data.licenses.length}`, `Contracts: ${data.contracts.length}`),
    ...section('Vendors', bullets(data.vendors.map((item) => compact ? item.name : `${item.name} (${vendorTypeLabel(item.vendorType)}) - ${item.supportEmail || item.supportPhone || 'support contact missing'}${extra(item)}`), 'No vendors documented')),
    ...section('Licenses', bullets(data.licenses.map((item) => `${item.name}${compact ? '' : ` - ${licenseTypeLabel(item.licenseType)}`} - renewal ${item.renewalDate || item.expiryDate || 'not scheduled'}${extra(item)}`), 'No licenses documented')),
    ...section('Contracts', bullets(data.contracts.map((item) => `${item.name}${compact ? '' : ` - ${contractTypeLabel(item.contractType)}`} - renewal ${item.renewalDate || item.endDate || 'not scheduled'}${extra(item)}`), 'No contracts documented')),
    ...notes(context, [...data.vendors, ...data.licenses, ...data.contracts].map((item) => [item.name, item.notes])),
  ]
}

const networkGaps = ({ missing }: Context) => missing.filter((item) => item.objectType === 'Network')
const networkSection = ({ data, options }: Context, title: string, types: string[]) => section(title, '', networkObjectList(data, networkObjectsOfType(data, types), '###', options.detailLevel))
const portTables = ({ data, workspace }: Context) => [switchPortMatrixList(data, workspace.id, '###'), '', patchPanelMappingList(data, workspace.id, '###')]

function networkOverview(context: Context) {
  const { data, workspace, compact } = context
  const counts = section('Network Overview', '', networkCounts(data, workspace.id, networkGaps(context)))
  if (compact) return [...counts, ...section('Network Records', networkSummary(data))]
  return [
    ...counts,
    ...networkSection(context, 'VLANs and Subnets', vlanTypes),
    ...section('Switches and Ports', '', ...portTables(context), '', rackLayoutList(data, workspace.id, '###')),
    ...networkSection(context, 'Switch and Port Records', switchTypes),
    ...networkSection(context, 'WiFi and Access Points', wifiTypes),
    ...networkSection(context, 'Firewalls and Internet', internetTypes),
    ...section('IP Address Registry', '', ipAddressRegistryList(data, '###')),
    ...section('Subnet and VLAN Usage', '', subnetVlanUsageList(data, workspace.id, '###')),
  ]
}

function workspaceHandover(context: Context) {
  const { data, workspace, missing, compact, extended, generatedAt } = context
  const captures = data.captureNotes.filter((note) => isActiveCaptureStatus(note.status))
  const renewals = buildRenewalItems(data, workspace.id, generatedAt)
  return [
    ...section('Workspace Overview', '', `Support level: ${workspace.supportLevel}`, `Documentation quality: ${workspace.qualityScore}%`,
      ...(['sites', 'users', 'assets', 'services', 'vendors', 'licenses', 'contracts'] as const).map((name) => `${name[0].toUpperCase()}${name.slice(1)}: ${data[name].length}`)),
    ...metadata(context, workspace, 'workspace'),
    ...notes(context, [['Description', workspace.description], ['Attention', workspace.attentionSummary], ...data.sites.map((site): [string, string] => [site.name, site.notes])]),
    ...section('Services', bullets(data.services.map((item) => serviceLine(item, context)), 'No services documented')),
    ...(compact ? [] : section('Vendors and Renewals', bullets(renewals.map((item) => `${item.objectName} (${item.objectType}) - ${item.label}${item.date ? ` on ${item.date}` : ''}`), 'No renewals documented'))),
    ...gapSection(context, missing.filter((item) => item.severity === 'critical'), 'Critical Documentation Debt'),
    ...issueSection(context, data.knownIssues),
    ...procedureSection(context, data.procedures),
    ...(compact ? [] : section('Open Capture Notes / Unprocessed Knowledge', bullets(captures.map((note) => `${note.title ? `${note.title}: ` : ''}${note.rawText}`), 'No open capture notes'))),
    ...(extended ? [
      ...section('Sites and Locations', bullets(data.sites.map((site) => `${recordName(site)}: ${data.locations.filter((item) => item.siteId === site.id).map((item) => item.name).join(', ') || 'no locations documented'}`), 'No sites documented')),
      ...section('Assets', bullets(data.assets.map((item) => assetLine(item, context)), 'No assets documented')),
      ...section('Users', bullets(data.users.map((item) => `${item.displayName} (${item.role || 'role missing'}) - ${item.email || 'no email'}`), 'No users documented')),
    ] : []),
  ]
}
