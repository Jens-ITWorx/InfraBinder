import type { LocalFirstData } from '../types/dataContracts'
import { defaultIncludeSettings, applyIncludeSettings, includedGaps } from './documentationPackSections'
import {
  assetList,
  attachmentList,
  buildAttachmentFiles,
  buildStoredAttachmentFiles,
  contractList,
  getScopeLabel,
  handoverNotes,
  issueList,
  licenseList,
  markdownHeader,
  md,
  missingFor,
  missingList,
  missingSummary,
  networkOverviewList,
  packHistoryList,
  packNetworkList,
  procedureList,
  procedureRunList,
  renewalList,
  safeName,
  savedDocumentsList,
  savedViewOverviewList,
  serviceEscalationLines,
  serviceList,
  siteList,
  tagOverviewList,
  userList,
  vendorList,
  workspaceSummary,
  type PackContext,
} from './documentationPackContent'
import type { DocumentationPack, DocumentationPackFile, DocumentationPackIncludeSettings, DocumentationPackOptions } from './documentationPackTypes'
import { commandSnippetList } from './commandSnippets'
import { exportWorkspaceData } from './importExportBackup'
import { buildReviewIssues } from './lifecycle'
import { bullets } from './markdownFormat'
import { internetTypes, ipAddressRegistryList, networkObjectsOfType, patchPanelMappingList, rackLayoutList, subnetVlanUsageList, switchPortMatrixList, switchTypes, vlanTypes, wifiTypes } from './networkMarkdown'
import { buildProcedureReviewPolicyMarkdown } from './procedurePolicies'
import { reviewableEntitiesForHealth } from './reportWorkspaceHealth'
import { scopeRecordData, scopeWorkspaceData } from './workspaceDataScope'
import { buildMissingInformation } from './workspaceMissingInformation'

type Header = (title: string) => string

const switchedOff = 'This section is switched off in the selected pack template.'

export function buildDocumentationPack(data: LocalFirstData, options: DocumentationPackOptions, generatedAt = new Date().toISOString()): DocumentationPack {
  const workspace = data.workspaces.find((item) => item.id === options.workspaceId)
  if (!workspace) throw new Error('Workspace not found')

  const all = scopeWorkspaceData(data, workspace.id)
  const include = { ...(options.includeSettings ?? defaultIncludeSettings()), ...subjectOf(options) }
  const scoped = packScope(all, options)
  const context: PackContext = {
    data: applyIncludeSettings(scoped?.data ?? all, include),
    workspace,
    include,
    gaps: includedGaps(buildMissingInformation(all, workspace.id).filter((item) => !scoped || scoped.ids.has(item.objectId)), include),
  }
  const scopeLabel = getScopeLabel(all, workspace, options)
  const header: Header = (title) => markdownHeader(title, context, scopeLabel, generatedAt)
  const files = buildFiles(context, options, header, all)
  const attachments = options.packType === 'missing-information' ? [] : context.data.attachments
  const binaryFiles = buildAttachmentFiles(attachments)

  return {
    packType: options.packType,
    workspace,
    scopeLabel,
    folderName: `${safeName(workspace.name)}_${options.packType}_pack`,
    generatedAt,
    files,
    attachments,
    counts: {
      sites: context.data.sites.filter((item) => !scoped || scoped.ids.has(item.id)).length,
      assets: context.data.assets.length,
      services: context.data.services.length,
      attachments: attachments.length,
      debt: context.gaps.length,
    },
    binaryFiles,
    includedCount: files.length + binaryFiles.length,
    excludedCount: 0,
  }
}

export function getPackFileNames(pack: DocumentationPack) {
  return pack.files.map((file) => file.name)
}

export async function hydrateDocumentationPackAttachmentFiles(pack: DocumentationPack) {
  const stored = await buildStoredAttachmentFiles(pack.attachments)
  const binaryFiles = stored.length ? stored : pack.binaryFiles
  return { ...pack, binaryFiles, includedCount: pack.files.length + binaryFiles.length }
}

export function parsePackJsonFile(pack: DocumentationPack, filename: string) {
  const file = pack.files.find((item) => item.name === filename)
  if (!file) throw new Error(`Pack file not found: ${filename}`)
  return JSON.parse(file.content)
}

/** The subject of a pack cannot be switched off by a template: a service runbook always describes its service. */
function subjectOf({ packType }: DocumentationPackOptions): Partial<DocumentationPackIncludeSettings> {
  if (packType === 'service-runbook') return { includeServices: true }
  return packType === 'missing-information' ? { includeMissingInfo: true } : {}
}

function packScope(data: LocalFirstData, options: DocumentationPackOptions) {
  // An unknown id selects nothing; it must never fall back to some other record.
  const known = (items: Array<{ id: string }>, id?: string) => items.some((item) => item.id === id) ? id as string : 'nothing-selected'
  if (options.packType === 'site-handover') return scopeRecordData(data, 'site', known(data.sites, options.siteId))
  if (options.packType === 'service-runbook') return scopeRecordData(data, 'service', known(data.services, options.serviceId))
  return undefined
}

function buildFiles(context: PackContext, options: DocumentationPackOptions, header: Header, all: LocalFirstData): DocumentationPackFile[] {
  if (options.packType === 'site-handover') return buildSitePack(context, options, header)
  if (options.packType === 'service-runbook') return buildServicePack(context, header)
  if (options.packType === 'missing-information') return buildMissingPack(context, header)
  return buildFullWorkspacePack(context, header, all)
}

/** `all` still has the links to switched-off sections: a port tied to a hidden asset has no gap. */
function buildFullWorkspacePack(context: PackContext, header: Header, all: LocalFirstData): DocumentationPackFile[] {
  const { data, include, workspace } = context
  const file = (name: string, title: string, content: string) => md(name, `${header(title)}\n${content}`)
  const suppliers = include.includeVendorsLicensesContracts
  return [
    file('01_workspace_overview.md', 'Workspace Overview', workspaceSummary(context)),
    file('02_sites.md', 'Sites', siteList(context, data.sites)),
    file('03_users.md', 'Users', userList(context, data.users)),
    include.includeAssets && file('04_assets.md', 'Assets', assetList(context, data.assets)),
    include.includeServices && file('05_services.md', 'Services', serviceList(context, data.services)),
    file('06_procedures.md', 'Procedures', procedureList(context, data.procedures)),
    include.includeKnownIssues && file('07_known_issues.md', 'Known Issues', issueList(context, data.knownIssues)),
    include.includeMissingInfo && file('08_missing_information.md', 'Missing Information', missingList(context)),
    file('09_handover.md', 'Handover Notes', handoverNotes(context)),
    include.includeAttachmentsMetadata && file('10_attachments.md', 'Attachments / Evidence', attachmentList(data, data.attachments)),
    suppliers && file('11_vendors.md', 'Vendors', vendorList(context, data.vendors)),
    suppliers && file('12_licenses.md', 'Licenses', licenseList(context, data.licenses)),
    suppliers && file('13_contracts.md', 'Contracts', contractList(context, data.contracts)),
    suppliers && file('14_renewals.md', 'Renewals', renewalList(context)),
    ...(include.includeNetwork ? [
      file('15_network_overview.md', 'Network Overview', networkOverviewList(context)),
      file('16_vlans_subnets.md', 'VLANs and Subnets', packNetworkList(context, networkObjectsOfType(data, vlanTypes))),
      file('17_switches_ports.md', 'Switches and Ports', [
        switchPortMatrixList(all, workspace.id, '##', include),
        patchPanelMappingList(all, workspace.id, '##', include),
        rackLayoutList(data, workspace.id, '##', include),
        packNetworkList(context, networkObjectsOfType(data, switchTypes)),
      ].join('\n\n')),
      file('18_wifi_access_points.md', 'WiFi and Access Points', packNetworkList(context, networkObjectsOfType(data, wifiTypes))),
      file('19_firewalls_internet.md', 'Firewalls and Internet', packNetworkList(context, networkObjectsOfType(data, internetTypes))),
      file('20_ip_registry.md', 'IP Address Registry', ipAddressRegistryList(data, '##', include)),
      file('21_subnet_vlan_usage.md', 'Subnet and VLAN Usage', subnetVlanUsageList(data, workspace.id, '##', include)),
    ] : []),
    file('22_saved_documents.md', 'Saved Documents', savedDocumentsList(data.documents, data.documentVersions)),
    file('23_pack_history.md', 'Pack History', packHistoryList(data.packExports)),
    file('24_tags.md', 'Tags', tagOverviewList(data.tags)),
    file('25_saved_views.md', 'Saved Views', savedViewOverviewList(data.savedViews, data.tags)),
    file('26_procedure_runs.md', 'Procedure Runs', procedureRunList(data.procedureRuns)),
    file('27_command_library.md', 'Command Library', commandSnippetList(data, data.commandSnippets)),
    file('28_procedure_review_policies.md', 'Procedure Review Policies', include.includeReviewLifecycle ? buildProcedureReviewPolicyMarkdown(data, workspace.id) : switchedOff),
    {
      name: 'data_export.json',
      type: 'json' as const,
      content: JSON.stringify(exportWorkspaceData(data, workspace.id), null, 2),
    },
  ].filter((file) => file !== false)
}

function buildSitePack(context: PackContext, options: DocumentationPackOptions, header: Header): DocumentationPackFile[] {
  const { data, include } = context
  const site = data.sites.find((item) => item.id === options.siteId)
  return [
    md('01_site_overview.md', `${header('Site Overview')}\n${site ? siteList(context, [site]) : '- No site selected.'}\n\n## Users\n${bullets(data.users.map((user) => `${user.displayName} (${user.role || 'role missing'}) - ${user.email || 'no email'}`), 'No users linked to this site.')}`),
    md('02_site_assets.md', `${header('Site Assets')}\n${include.includeAssets ? assetList(context, data.assets) : switchedOff}`),
    md('03_site_services.md', `${header('Site Services')}\n${include.includeServices ? serviceList(context, data.services) : switchedOff}`),
    md('04_site_known_issues.md', `${header('Site Known Issues')}\n${include.includeKnownIssues ? issueList(context, data.knownIssues) : switchedOff}`),
    md('05_site_procedures.md', `${header('Site Procedures')}\n${procedureList(context, data.procedures)}`),
    md('06_site_missing_information.md', `${header('Site Missing Information')}\n${missingListOrOff(context)}`),
    md('07_site_handover.md', `${header('Site Handover')}\n${handoverNotes(context, true)}`),
  ]
}

function buildServicePack(context: PackContext, header: Header): DocumentationPackFile[] {
  const { data, include } = context
  const service = data.services[0]
  return [
    md('01_service_description.md', `${header('Service Description')}\n${service ? serviceList(context, [service]) : '- No service selected.'}\n\n${handoverNotes(context, true)}`),
    md('02_related_assets.md', `${header('Related Assets')}\n${include.includeAssets ? assetList(context, data.assets) : switchedOff}`),
    md('03_procedures.md', `${header('Procedures')}\n${procedureList(context, data.procedures)}`),
    md('04_known_issues.md', `${header('Known Issues')}\n${include.includeKnownIssues ? issueList(context, data.knownIssues) : switchedOff}`),
    md('05_escalation.md', `${header('Escalation')}\n${service ? serviceEscalationLines(service) : '- No service selected.'}`),
    md('06_missing_information.md', `${header('Missing Information')}\n${missingListOrOff(context)}`),
  ]
}

const missingListOrOff = (context: PackContext) => context.include.includeMissingInfo ? missingList(context) : switchedOff

function buildMissingPack(context: PackContext, header: Header): DocumentationPackFile[] {
  const { data, include, workspace, gaps } = context
  const reviewIssues = include.includeReviewLifecycle ? buildReviewIssues(reviewableEntitiesForHealth(data, workspace.id)) : []
  const reviewSection = (title: string, lines: string[]) => include.includeReviewLifecycle ? `\n\n## ${title}\n${bullets(lines, 'No review issues.')}` : ''
  return [
    md('01_missing_information_summary.md', `${header('Missing Information Summary')}\n${missingSummary(context)}${reviewSection('Review Issues', reviewIssues.map((item) => `[${item.severity}] ${item.entityName}: ${item.category.replaceAll('_', ' ')} - ${item.summary}`))}`),
    md('02_assets_missing_info.md', `${header('Assets Missing Info')}\n${include.includeAssets ? missingFor(context, 'Asset') : switchedOff}`),
    md('03_services_missing_info.md', `${header('Services Missing Info')}\n${include.includeServices ? missingFor(context, 'Service') : switchedOff}`),
    md('04_procedures_missing_info.md', `${header('Procedures Missing Info')}\n${missingFor(context, 'Procedure')}`),
    md('05_recommended_next_actions.md', `${header('Recommended Next Actions')}\n${bullets(gaps.map((item) => `${item.objectName}: ${item.suggestedAction}`), 'No missing-information actions.')}${reviewSection('Review Follow-up', reviewIssues.map((item) => `${item.entityName}: ${item.summary}`))}`),
  ]
}
