import type { Attachment } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { exportWorkspaceData } from './importExport'
import { buildReviewIssues } from './lifecycle'
import { buildProcedureReviewPolicyMarkdown } from './procedurePolicies'
import { buildMissingInformation } from './workspaceMissingInformation'
import { byWorkspace } from './workspaceSelectors'
import type { DocumentationPack, DocumentationPackFile, DocumentationPackOptions } from './documentationPackTypes'
import {
  assetList,
  attachmentList,
  buildAttachmentFiles,
  buildStoredAttachmentFiles,
  commandLibraryList,
  contractList,
  defaultIncludeSettings,
  getScopeLabel,
  handoverNotes,
  ipAddressRegistryList,
  issueList,
  licenseList,
  md,
  missingFor,
  missingList,
  missingSummary,
  networkObjectList,
  networkOverviewList,
  packHistoryList,
  patchPanelMappingList,
  procedureList,
  procedureRunList,
  rackLayoutList,
  renewalList,
  reviewableEntities,
  savedDocumentsList,
  savedViewOverviewList,
  safeName,
  serviceList,
  siteList,
  subnetVlanUsageList,
  switchPortMatrixList,
  tagOverviewList,
  userList,
  vendorList,
  workspaceSummary,
  markdownHeader,
} from './documentationPackContent'

export function buildDocumentationPack(data: LocalFirstData, options: DocumentationPackOptions, generatedAt = new Date().toISOString()): DocumentationPack {
  const workspace = data.workspaces.find((item) => item.id === options.workspaceId)
  if (!workspace) throw new Error('Workspace not found')

  const scoped = scopeWorkspaceData(data, options.workspaceId)
  const scopeLabel = getScopeLabel(scoped, workspace, options)
  const folderName = `${safeName(workspace.name)}_${options.packType}_pack`
  const header = (title: string) => markdownHeader(title, workspace, scopeLabel, generatedAt)
  const files = buildFiles(scoped, options, header)
  const binaryFiles = buildAttachmentFiles(scoped.attachments)

  return {
    packType: options.packType,
    workspace,
    scopeLabel,
    folderName,
    generatedAt,
    files,
    binaryFiles,
    includedCount: files.length + binaryFiles.length,
    excludedCount: 0,
  }
}

export function getPackFileNames(pack: DocumentationPack) {
  return pack.files.map((file) => file.name)
}

export async function hydrateDocumentationPackAttachmentFiles(pack: DocumentationPack, attachments: Attachment[]) {
  const binaryFiles = await buildStoredAttachmentFiles(attachments)
  return {
    ...pack,
    binaryFiles: binaryFiles.length ? binaryFiles : pack.binaryFiles,
    includedCount: pack.files.length + (binaryFiles.length ? binaryFiles.length : pack.binaryFiles.length),
  }
}

export function parsePackJsonFile(pack: DocumentationPack, filename: string) {
  const file = pack.files.find((item) => item.name === filename)
  if (!file) throw new Error(`Pack file not found: ${filename}`)
  return JSON.parse(file.content)
}

function buildFiles(data: LocalFirstData, options: DocumentationPackOptions, header: (title: string) => string): DocumentationPackFile[] {
  if (options.packType === 'site-handover') return buildSitePack(data, options, header)
  if (options.packType === 'service-runbook') return buildServicePack(data, options, header)
  if (options.packType === 'missing-information') return buildMissingPack(data, options, header)
  return buildFullWorkspacePack(data, options, header)
}

function buildFullWorkspacePack(data: LocalFirstData, options: DocumentationPackOptions, header: (title: string) => string): DocumentationPackFile[] {
  const workspaceId = options.workspaceId
  const include = options.includeSettings ?? defaultIncludeSettings()
  const files = [
    md('01_workspace_overview.md', `${header('Workspace Overview')}\n${workspaceSummary(data, workspaceId)}`),
    md('02_sites.md', `${header('Sites')}\n${siteList(data.sites)}`),
    md('03_users.md', `${header('Users')}\n${userList(data, data.users)}`),
    include.includeAssets ? md('04_assets.md', `${header('Assets')}\n${assetList(data, data.assets)}`) : undefined,
    include.includeServices ? md('05_services.md', `${header('Services')}\n${serviceList(data, data.services)}`) : undefined,
    md('06_procedures.md', `${header('Procedures')}\n${procedureList(data.procedures)}`),
    include.includeKnownIssues ? md('07_known_issues.md', `${header('Known Issues')}\n${issueList(data, data.knownIssues)}`) : undefined,
    include.includeMissingInfo ? md('08_missing_information.md', `${header('Missing Information')}\n${missingList(data, workspaceId)}`) : undefined,
    md('09_handover.md', `${header('Handover Notes')}\n${handoverNotes(data, workspaceId)}`),
    include.includeAttachmentsMetadata ? md('10_attachments.md', `${header('Attachments / Evidence')}\n${attachmentList(data.attachments)}`) : undefined,
    include.includeVendorsLicensesContracts ? md('11_vendors.md', `${header('Vendors')}\n${vendorList(data, data.vendors)}`) : undefined,
    include.includeVendorsLicensesContracts ? md('12_licenses.md', `${header('Licenses')}\n${licenseList(data, data.licenses)}`) : undefined,
    include.includeVendorsLicensesContracts ? md('13_contracts.md', `${header('Contracts')}\n${contractList(data, data.contracts)}`) : undefined,
    include.includeVendorsLicensesContracts ? md('14_renewals.md', `${header('Renewals')}\n${renewalList(data, workspaceId)}`) : undefined,
    include.includeNetwork ? md('15_network_overview.md', `${header('Network Overview')}\n${networkOverviewList(data, workspaceId)}`) : undefined,
    include.includeNetwork ? md('16_vlans_subnets.md', `${header('VLANs and Subnets')}\n${networkObjectList(data, data.networkObjects.filter((item) => item.networkType === 'vlan' || item.networkType === 'subnet' || item.networkType === 'dhcp_scope'))}`) : undefined,
    include.includeNetwork ? md('17_switches_ports.md', `${header('Switches and Ports')}\n${switchPortMatrixList(data, workspaceId)}\n\n${patchPanelMappingList(data, workspaceId)}\n\n${rackLayoutList(data, workspaceId)}\n\n${networkObjectList(data, data.networkObjects.filter((item) => item.networkType === 'switch' || item.networkType === 'switch_port' || item.networkType === 'patch_panel' || item.networkType === 'patch_port'))}`) : undefined,
    include.includeNetwork ? md('18_wifi_access_points.md', `${header('WiFi and Access Points')}\n${networkObjectList(data, data.networkObjects.filter((item) => item.networkType === 'access_point' || item.networkType === 'ssid'))}`) : undefined,
    include.includeNetwork ? md('19_firewalls_internet.md', `${header('Firewalls and Internet')}\n${networkObjectList(data, data.networkObjects.filter((item) => item.networkType === 'firewall' || item.networkType === 'internet_line'))}`) : undefined,
    include.includeNetwork ? md('20_ip_registry.md', `${header('IP Address Registry')}\n${ipAddressRegistryList(data)}`) : undefined,
    include.includeNetwork ? md('21_subnet_vlan_usage.md', `${header('Subnet and VLAN Usage')}\n${subnetVlanUsageList(data, workspaceId)}`) : undefined,
    md('22_saved_documents.md', `${header('Saved Documents')}\n${savedDocumentsList(data.documents, data.documentVersions)}`),
    md('23_pack_history.md', `${header('Pack History')}\n${packHistoryList(data.packExports)}`),
    md('24_tags.md', `${header('Tags')}\n${tagOverviewList(data.tags)}`),
    md('25_saved_views.md', `${header('Saved Views')}\n${savedViewOverviewList(data.savedViews, data.tags)}`),
    md('26_procedure_runs.md', `${header('Procedure Runs')}\n${procedureRunList(data.procedureRuns)}`),
    md('27_command_library.md', `${header('Command Library')}\n${commandLibraryList(data, data.commandSnippets)}`),
    md('28_procedure_review_policies.md', `${header('Procedure Review Policies')}\n${buildProcedureReviewPolicyMarkdown(data, workspaceId)}`),
    {
      name: 'data_export.json',
      type: 'json' as const,
      content: JSON.stringify(exportWorkspaceData(data, workspaceId), null, 2),
    },
  ].filter((file): file is DocumentationPackFile => Boolean(file))
  return files
}

function buildSitePack(data: LocalFirstData, options: DocumentationPackOptions, header: (title: string) => string): DocumentationPackFile[] {
  const site = data.sites.find((item) => item.id === options.siteId && item.workspaceId === options.workspaceId) ?? data.sites[0]
  const locations = data.locations.filter((location) => location.siteId === site?.id)
  const locationIds = locations.map((location) => location.id)
  const assets = data.assets.filter((asset) => asset.siteId === site?.id || locationIds.includes(asset.locationId) || site?.assetIds?.includes(asset.id))
  const assetIds = assets.map((asset) => asset.id)
  const services = data.services.filter((service) => service.assetIds.some((id) => assetIds.includes(id)) || site?.serviceIds?.includes(service.id))
  const serviceIds = services.map((service) => service.id)
  const procedures = data.procedures.filter((procedure) => procedure.relatedAssetIds.some((id) => assetIds.includes(id)) || procedure.relatedServiceIds.some((id) => serviceIds.includes(id)) || assets.some((asset) => asset.procedureIds.includes(procedure.id)))
  const issues = data.knownIssues.filter((issue) => issue.linkedObjectIds.some((id) => assetIds.includes(id) || locationIds.includes(id)) || issue.procedureIds.some((id) => procedures.some((procedure) => procedure.id === id)))
  return [
    md('01_site_overview.md', `${header('Site Overview')}\n${site ? siteList([site]) : '- No site selected.'}\n\n## Locations\n${locations.map((location) => `- ${location.name} (${location.type || 'type missing'})${location.floor ? ` - floor ${location.floor}` : ''}${location.room ? ` - room ${location.room}` : ''}`).join('\n') || '- No locations documented.'}`),
    md('02_site_assets.md', `${header('Site Assets')}\n${assetList(data, assets)}`),
    md('03_site_services.md', `${header('Site Services')}\n${serviceList(data, services)}`),
    md('04_site_known_issues.md', `${header('Site Known Issues')}\n${issueList(data, issues)}`),
    md('05_site_procedures.md', `${header('Site Procedures')}\n${procedureList(procedures)}`),
    md('06_site_missing_information.md', `${header('Site Missing Information')}\n${missingList(data, options.workspaceId, assetIds, serviceIds, procedures.map((procedure) => procedure.id))}`),
    md('07_site_handover.md', `${header('Site Handover')}\n${handoverNotes(data, options.workspaceId, assets, services, procedures, issues)}`),
  ]
}

function buildServicePack(data: LocalFirstData, options: DocumentationPackOptions, header: (title: string) => string): DocumentationPackFile[] {
  const service = data.services.find((item) => item.id === options.serviceId && item.workspaceId === options.workspaceId) ?? data.services[0]
  const assets = data.assets.filter((asset) => service?.assetIds.includes(asset.id) || asset.serviceIds.includes(service?.id ?? ''))
  const procedures = data.procedures.filter((procedure) => service?.procedureIds.includes(procedure.id) || procedure.relatedServiceIds.includes(service?.id ?? ''))
  const issues = data.knownIssues.filter((issue) => service?.knownIssueIds.includes(issue.id) || issue.linkedObjectIds.includes(service?.id ?? ''))
  return [
    md('01_service_description.md', `${header('Service Description')}\n${service ? serviceList(data, [service]) : '- No service selected.'}`),
    md('02_related_assets.md', `${header('Related Assets')}\n${assetList(data, assets)}`),
    md('03_procedures.md', `${header('Procedures')}\n${procedureList(procedures)}`),
    md('04_known_issues.md', `${header('Known Issues')}\n${issueList(data, issues)}`),
    md('05_escalation.md', `${header('Escalation')}\n${service?.escalation || service?.notes || '- No escalation notes documented.'}`),
    md('06_missing_information.md', `${header('Missing Information')}\n${missingList(data, options.workspaceId, assets.map((asset) => asset.id), service ? [service.id] : [], procedures.map((procedure) => procedure.id))}`),
  ]
}

function buildMissingPack(data: LocalFirstData, options: DocumentationPackOptions, header: (title: string) => string): DocumentationPackFile[] {
  const missing = buildMissingInformation(data, options.workspaceId)
  const reviewIssues = buildReviewIssues(reviewableEntities(data))
  return [
    md('01_missing_information_summary.md', `${header('Missing Information Summary')}\n${missingSummary(missing)}\n\n## Review Issues\n${reviewIssues.map((item) => `- [${item.severity}] ${item.entityName}: ${item.category.replaceAll('_', ' ')} - ${item.summary}`).join('\n') || '- No review issues.'}`),
    md('02_assets_missing_info.md', `${header('Assets Missing Info')}\n${missingFor(missing, 'Asset')}`),
    md('03_services_missing_info.md', `${header('Services Missing Info')}\n${missingFor(missing, 'Service')}`),
    md('04_procedures_missing_info.md', `${header('Procedures Missing Info')}\n${missingFor(missing, 'Procedure')}`),
    md('05_recommended_next_actions.md', `${header('Recommended Next Actions')}\n${missing.map((item) => `- ${item.objectName}: ${item.suggestedAction}`).join('\n') || '- No missing-information actions.'}\n${reviewIssues.length ? `\n## Review Follow-up\n${reviewIssues.map((item) => `- ${item.entityName}: ${item.summary}`).join('\n')}` : ''}`),
  ]
}

function scopeWorkspaceData(data: LocalFirstData, workspaceId: string): LocalFirstData {
  return {
    workspaces: data.workspaces.filter((item) => item.id === workspaceId && !item.archivedAt),
    sites: byWorkspace(data.sites, workspaceId),
    locations: byWorkspace(data.locations, workspaceId),
    users: byWorkspace(data.users, workspaceId),
    assets: byWorkspace(data.assets, workspaceId),
    services: byWorkspace(data.services, workspaceId),
    procedures: byWorkspace(data.procedures, workspaceId),
    procedureRuns: byWorkspace(data.procedureRuns, workspaceId),
    commandSnippets: byWorkspace(data.commandSnippets, workspaceId),
    knownIssues: byWorkspace(data.knownIssues, workspaceId),
    vendors: byWorkspace(data.vendors, workspaceId),
    licenses: byWorkspace(data.licenses, workspaceId),
    contracts: byWorkspace(data.contracts, workspaceId),
    networkObjects: byWorkspace(data.networkObjects, workspaceId),
    ipAddressRecords: byWorkspace(data.ipAddressRecords ?? [], workspaceId),
    racks: byWorkspace(data.racks, workspaceId),
    rackUnits: byWorkspace(data.rackUnits, workspaceId),
    captureNotes: byWorkspace(data.captureNotes, workspaceId),
    attachments: byWorkspace(data.attachments, workspaceId),
    documents: byWorkspace(data.documents, workspaceId),
    documentVersions: byWorkspace(data.documentVersions, workspaceId),
    packExports: byWorkspace(data.packExports, workspaceId),
    tags: byWorkspace(data.tags, workspaceId),
    savedViews: byWorkspace(data.savedViews, workspaceId),
    templates: [],
    auditEvents: data.auditEvents.filter((event) => event.workspaceId === workspaceId),
  }
}
