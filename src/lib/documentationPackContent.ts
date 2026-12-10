import type { Asset, Attachment, CommandSnippet, Contract, Document, DocumentVersion, KnownIssue, License, NetworkObject, PackExport, Procedure, ProcedureRun, ReviewStatus, SavedView, Service, Site, Tag, User, Vendor, Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { attachmentCategoryLabel } from './attachments'
import { dataUrlToBytes, loadAttachmentBlobDataUrl } from './attachmentBlobStore'
import { isActiveCaptureStatus } from './capture'
import { commandSnippetList } from './commandSnippets'
import { getReviewState, reviewStatusFromState } from './lifecycle'
import { buildNetworkMissingInformation, buildNetworkOverview, buildPatchPanelMapping, buildRackLayout, buildSubnetUsageReport, buildSwitchPortMatrix } from './networkReports'
import { networkTypeLabel } from './networkUtils'
import { procedureStepsMarkdown } from './procedures'
import { buildMissingInformation } from './workspaceMissingInformation'
import { getLocationName, getSiteName } from './workspaceSelectors'
import { buildContractDocumentStatus, buildRenewalItems, contractTypeLabel, licenseTypeLabel, vendorTypeLabel } from './vendors'
import type { DocumentationPackBinaryFile, DocumentationPackFile, DocumentationPackIncludeSettings, DocumentationPackOptions } from './documentationPackTypes'

export function markdownHeader(title: string, workspace: Workspace, scope: string, generatedAt: string) {
  return [
    `# ${title}`,
    '',
    `Workspace: ${workspace.name}`,
    `Scope: ${scope}`,
    `Generated at: ${generatedAt}`,
    'Data source: local-first browser data',
    'Included: current workspace data only',
    'Excluded: all other workspaces',
    '',
  ].join('\n')
}

export function workspaceSummary(data: LocalFirstData, workspaceId: string) {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  return [
    `Support level: ${workspace?.supportLevel ?? 'Unknown'}`,
    `Documentation quality: ${workspace?.qualityScore ?? 0}%`,
    `Sites: ${data.sites.length}`,
    `Users: ${data.users.length}`,
    `Assets: ${data.assets.length}`,
    `Services: ${data.services.length}`,
    workspace ? reviewLines(workspace) : '- Review status: unknown',
    '',
    `Attention summary: ${workspace?.attentionSummary ?? 'None documented.'}`,
  ].join('\n')
}

export function siteList(sites: Site[]) {
  return sites.map((site) => `## ${site.name}\n- Type: ${site.type}\n- Tags: ${tagNames(site.tagIds)}\n- Address: ${site.address || 'Not documented'}\n- Primary contact: ${site.primaryContact || 'Not documented'}\n${reviewLines(site)}\n- Notes: ${site.notes}`).join('\n\n') || '- No sites documented.'
}

export function userList(data: LocalFirstData, users: User[]) {
  return users.map((user) => `## ${user.displayName}\n- Username: ${user.username}\n- Email: ${user.email || 'Not documented'}\n- Department: ${user.department}\n- Role: ${user.role}\n- Location: ${getLocationName(data, user.locationId)}\n${reviewLines(user)}\n- Assets: ${names(user.assetIds, data.assets)}\n- Services: ${names(user.serviceIds, data.services)}\n- Support notes: ${user.supportNotes}`).join('\n\n') || '- No users documented.'
}

export function assetList(data: LocalFirstData, assets: Asset[]) {
  return assets.map((asset) => `## ${asset.name}\n- Type: ${asset.assetType}\n- Tags: ${tagNames(asset.tagIds, data.tags)}\n- Brand/model: ${asset.brand} ${asset.model}\n- Site: ${getSiteName(data, asset.siteId)}\n- Location: ${getLocationName(data, asset.locationId)}\n- Status: ${asset.status.replaceAll('_', ' ')}\n- IP address: ${asset.ipAddress || 'Not documented'}\n- Asset tag: ${asset.assetTag || 'Not documented'}\n- Serial number: ${asset.serialNumber || 'Not documented'}\n${reviewLines(asset)}\n- Services: ${names(asset.serviceIds, data.services)}\n- Procedures: ${names(asset.procedureIds, data.procedures, 'title')}\n- Known issues: ${names(asset.knownIssueIds, data.knownIssues, 'title')}\n- Missing fields: ${asset.missingFields.join(', ') || 'None'}`).join('\n\n') || '- No assets documented.'
}

export function serviceList(data: LocalFirstData, services: Service[]) {
  return services.map((service) => `## ${service.name}\n- Purpose: ${service.purpose}\n- Tags: ${tagNames(service.tagIds, data.tags)}\n- Criticality: ${service.criticality}\n- Owner: ${service.owner}\n${reviewLines(service)}\n- Dependencies: ${service.dependencies.join(', ') || 'None documented'}\n- Assets: ${names(service.assetIds, data.assets)}\n- Procedures: ${names(service.procedureIds, data.procedures, 'title')}\n- Known issues: ${names(service.knownIssueIds, data.knownIssues, 'title')}\n${serviceEscalationLines(service)}\n- Escalation: ${service.escalation || service.notes || 'Not documented'}`).join('\n\n') || '- No services documented.'
}

export function procedureList(procedures: Procedure[]) {
  return procedures.map((procedure) => `## ${procedure.title}\n- Category: ${procedure.category}\n- Tags: ${tagNames(procedure.tagIds)}\n- Purpose: ${procedure.purpose}\n- When to use: ${procedure.whenToUse}\n${reviewLines(procedure)}\n- Requirements: ${procedure.requirements.join(', ') || 'None documented'}\n\n### Steps\n${procedureStepsMarkdown(procedure)}\n\n- Verification: ${procedure.verification || 'Not documented'}\n- Escalation: ${procedure.escalation || 'Not documented'}`).join('\n\n') || '- No procedures documented.'
}

export function issueList(data: LocalFirstData, issues: KnownIssue[]) {
  return issues.map((issue) => `## ${issue.title}\n- Status: ${issue.status.replaceAll('_', ' ')}\n- Linked objects: ${names(issue.linkedObjectIds, [...data.assets, ...data.services, ...data.procedures, ...data.locations], 'name', 'title')}\n${reviewLines(issue)}\n- Symptoms: ${issue.symptoms}\n- Impact: ${issue.impact}\n- Workaround: ${issue.workaround}\n- Permanent fix: ${issue.permanentFix || 'Not documented'}\n- Last observed: ${issue.lastObserved}`).join('\n\n') || '- No known issues documented.'
}

export function vendorList(data: LocalFirstData, vendors: Vendor[]) {
  return vendors.map((vendor) => `## ${vendor.name}\n- Type: ${vendorTypeLabel(vendor.vendorType)}\n- Website: ${vendor.website || 'Not documented'}\n- Support URL: ${vendor.supportUrl || 'Not documented'}\n- Support email: ${vendor.supportEmail || 'Not documented'}\n- Support phone: ${vendor.supportPhone || 'Not documented'}\n${vendorSupportLines(vendor)}\n- Account reference: ${vendor.accountReference || 'Not documented'}\n- Credential location reference: ${vendor.credentialLocation || 'Not documented'}\n${costLines(vendor)}\n${reviewLines(vendor)}\n- Assets: ${names(vendor.linkedAssetIds, data.assets)}\n- Services: ${names(vendor.linkedServiceIds, data.services)}\n- Contracts: ${names(vendor.linkedContractIds, data.contracts)}\n- Notes: ${vendor.notes || 'No notes documented.'}`).join('\n\n') || '- No vendors documented.'
}

export function licenseList(data: LocalFirstData, licenses: License[]) {
  return licenses.map((license) => `## ${license.name}\n- Product: ${license.productName || 'Not documented'}\n- Type: ${licenseTypeLabel(license.licenseType)}\n- Vendor: ${data.vendors.find((vendor) => vendor.id === license.vendorId)?.name ?? 'Not linked'}\n- Seats: ${license.seatCount || 'Not seat based'}\n- Renewal date: ${license.renewalDate || 'Not scheduled'}\n- Expiry date: ${license.expiryDate || 'Not documented'}\n- Portal URL: ${license.portalUrl || 'Not documented'}\n- License location reference: ${license.licenseLocation || 'Not documented'}\n${costLines(license)}\n${reviewLines(license)}\n- Assigned users: ${names(license.assignedUserIds, data.users, 'displayName')}\n- Linked assets: ${names(license.linkedAssetIds, data.assets)}\n- Linked services: ${names(license.linkedServiceIds, data.services)}\n- Notes: ${license.notes || 'No notes documented. Do not store license keys in InfraBinder.'}`).join('\n\n') || '- No licenses documented.'
}

export function contractList(data: LocalFirstData, contracts: Contract[]) {
  return contracts.map((contract) => `## ${contract.name}\n- Type: ${contractTypeLabel(contract.contractType)}\n- Vendor: ${data.vendors.find((vendor) => vendor.id === contract.vendorId)?.name ?? 'Not linked'}\n- Start date: ${contract.startDate || 'Not documented'}\n- End date: ${contract.endDate || 'Not documented'}\n- Renewal date: ${contract.renewalDate || 'Not scheduled'}\n- Support level: ${contract.supportLevel || 'Not documented'}\n${contractEscalationLines(contract)}\n${contractDocumentLines(data, contract)}\n${costLines(contract)}\n${reviewLines(contract)}\n- SLA notes: ${contract.slaNotes || 'Not documented'}\n- Contact notes: ${contract.contactNotes || 'Not documented'}\n- Linked assets: ${names(contract.linkedAssetIds, data.assets)}\n- Linked services: ${names(contract.linkedServiceIds, data.services)}\n- Attachments: ${names(contract.documentAttachmentIds, data.attachments, 'fileName')}\n- Notes: ${contract.notes || 'No notes documented.'}`).join('\n\n') || '- No contracts documented.'
}

export function renewalList(data: LocalFirstData, workspaceId: string) {
  const renewals = buildRenewalItems(data, workspaceId)
  if (!renewals.length) return '- No renewals documented.'
  return [
    '| Type | Name | Vendor | Renewal status | Date | Days until | Source | Attachment status |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...renewals.map((item) => {
      const attachmentStatus = item.objectType === 'Contract'
        ? buildContractDocumentStatus(data.contracts.find((contract) => contract.id === item.objectId)!, data).label
        : 'n/a'
      return `| ${item.objectType} | ${item.objectName} | ${item.vendorName} | ${item.label} | ${item.date || 'Not scheduled'} | ${item.daysUntil ?? 'n/a'} | ${item.sourceDateField} | ${attachmentStatus} |`
    }),
    '',
    '## Renewal status',
    ...renewals.map((item) => `- ${item.objectName}: ${item.label}${item.date ? ` (${item.date})` : ''}`),
  ].join('\n')
}

export function networkOverviewList(data: LocalFirstData, workspaceId: string) {
  const overview = buildNetworkOverview(data, workspaceId)
  const missing = buildNetworkMissingInformation(data, workspaceId)
  return [
    `VLANs: ${overview.vlans}`,
    `Subnets: ${overview.subnets}`,
    `Switches: ${overview.switches}`,
    `Documented ports: ${overview.documentedPorts}`,
    `APs/SSIDs: ${overview.wifi}`,
    `Firewalls/internet lines: ${overview.firewallsAndInternet}`,
    `DNS/DHCP records: ${overview.dnsDhcp}`,
    '',
    '## Missing Network Information',
    missing.length ? missing.map((item) => `- [${item.severity}] ${item.objectName}: ${item.field} - ${item.suggestedAction}`).join('\n') : '- No network documentation gaps.',
    '',
    '## Network Objects',
    networkObjectList(data, data.networkObjects),
  ].join('\n')
}

export function networkObjectList(data: LocalFirstData, items: NetworkObject[]) {
  return items.map((item) => [
    `## ${item.name}`,
    `- Type: ${networkTypeLabel(item.networkType)}`,
    `- Status: ${item.status}`,
    item.siteId ? `- Site: ${getSiteName(data, item.siteId)}` : '- Site: Not linked',
    item.locationId ? `- Location: ${getLocationName(data, item.locationId)}` : '- Location: Not linked',
    item.vlanId ? `- VLAN ID: ${item.vlanId}` : '',
    item.cidr ? `- CIDR: ${item.cidr}` : '',
    item.gateway ? `- Gateway: ${item.gateway}` : '',
    item.dnsName ? `- DNS/DHCP name: ${item.dnsName}` : '',
    item.ipAddress ? `- IP address: ${item.ipAddress}` : '',
    item.portLabel ? `- Port label: ${item.portLabel}` : '',
    item.parentNetworkObjectId ? `- Parent: ${data.networkObjects.find((parent) => parent.id === item.parentNetworkObjectId)?.name ?? item.parentNetworkObjectId}` : '',
    `- Assets: ${names(item.linkedAssetIds, data.assets)}`,
    `- Services: ${names(item.linkedServiceIds, data.services)}`,
    `- Locations: ${names(item.linkedLocationIds, data.locations)}`,
    `- Vendors: ${names(item.linkedVendorIds, data.vendors)}`,
    `- Contracts: ${names(item.linkedContractIds, data.contracts)}`,
    `- Known issues: ${names(item.linkedKnownIssueIds, data.knownIssues, 'title')}`,
    reviewLines(item),
    `- Description: ${item.description || 'Not documented'}`,
    `- Notes: ${item.notes || 'No notes documented.'}`,
  ].filter(Boolean).join('\n')).join('\n\n') || '- No network objects documented.'
}

export function switchPortMatrixList(data: LocalFirstData, workspaceId: string) {
  const matrix = buildSwitchPortMatrix(data, workspaceId)
  if (!matrix.rows.length) return '## Switch Port Matrix\n\n- No switch ports documented.'
  return [
    '## Switch Port Matrix',
    '',
    '| Switch | Port | Status | VLAN | Patch panel | Location | Asset | Review | Missing info |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...matrix.rows.map((row) => `| ${row.switchName} | ${row.portLabel} | ${row.status} | ${row.vlanId ?? 'Not documented'} | ${row.patchPanelName || 'Not linked'} | ${row.locationNames.join(', ') || 'None linked'} | ${row.assetNames.join(', ') || 'None linked'} | ${row.reviewStatus} | ${row.missingInfo.join(', ') || 'None'} |`),
    '',
    '## Missing Port Labels / Relations',
    matrix.missingLabels.length ? matrix.missingLabels.map((row) => `- ${row.switchName} ${row.portLabel}: ${row.missingInfo.join(', ') || 'Missing port label'}`).join('\n') : '- No switch port label or relation gaps.',
  ].join('\n')
}

export function patchPanelMappingList(data: LocalFirstData, workspaceId: string) {
  const mapping = buildPatchPanelMapping(data, workspaceId)
  if (!mapping.rows.length) return '## Patch Panel Mapping\n\n- No patch panel ports documented.'
  return [
    '## Patch Panel Mapping',
    '',
    '| Patch panel | Patch port | Switch | Switch port | Location | Asset | Review | Missing info |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...mapping.rows.map((row) => `| ${row.patchPanelName} | ${row.patchPortLabel} | ${row.switchName} | ${row.switchPortLabel} | ${row.locationNames.join(', ') || 'None linked'} | ${row.assetNames.join(', ') || 'None linked'} | ${row.reviewStatus} | ${row.missingInfo.join(', ') || 'None'} |`),
    '',
    '## Missing Patch Labels / Physical Links',
    mapping.missingLabels.length ? mapping.missingLabels.map((row) => `- ${row.patchPanelName} ${row.patchPortLabel}: ${row.missingInfo.join(', ') || 'Missing patch port label'}`).join('\n') : '- No patch panel label or physical-link gaps.',
  ].join('\n')
}

export function rackLayoutList(data: LocalFirstData, workspaceId: string) {
  const layout = buildRackLayout(data, workspaceId)
  if (!layout.racks.length) return '## Rack Layout\n\n- No racks documented.'
  const rows = layout.units.length
    ? layout.units.map((unit) => `| ${unit.rackName} | U${unit.unit} | ${unit.assetName || unit.label || 'No asset linked'} | ${unit.assetType || 'Rack note'} | ${unit.notes || 'No notes documented.'} |`)
    : ['| No rack units documented | - | - | - | Add unit positions for rack-mounted assets. |']
  const gaps = layout.missingRackPositions.length
    ? layout.missingRackPositions.map((item) => `- ${item.objectName}: ${item.suggestedAction}`).join('\n')
    : '- No rack-mounted asset position gaps.'
  return [
    '## Rack Layout',
    '',
    '| Rack | Unit | Asset / label | Type | Notes |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '## Rack Position Gaps',
    gaps,
  ].join('\n')
}

export function ipAddressRegistryList(data: LocalFirstData) {
  return (data.ipAddressRecords ?? []).map((item) => [
    `## ${item.ipAddress}`,
    `- Status: ${item.status}`,
    item.subnetId ? `- Subnet: ${data.networkObjects.find((networkObject) => networkObject.id === item.subnetId)?.name ?? item.subnetId}` : '- Subnet: Not linked',
    item.linkedAssetId ? `- Asset: ${data.assets.find((asset) => asset.id === item.linkedAssetId)?.name ?? item.linkedAssetId}` : '- Asset: Not linked',
    item.linkedNetworkObjectId ? `- Network object: ${data.networkObjects.find((networkObject) => networkObject.id === item.linkedNetworkObjectId)?.name ?? item.linkedNetworkObjectId}` : '- Network object: Not linked',
    `- Services: ${names(item.linkedServiceIds, data.services)}`,
    reviewLines(item),
    `- Notes: ${item.notes || 'No notes documented.'}`,
  ].filter(Boolean).join('\n')).join('\n\n') || '- No IP address registry records documented.'
}

export function subnetVlanUsageList(data: LocalFirstData, workspaceId: string) {
  const report = buildSubnetUsageReport(data, workspaceId)
  const subnetLines = report.subnets.length
    ? report.subnets.map((subnet) => [
      `## ${subnet.name}`,
      `- CIDR: ${subnet.cidr || 'Not documented'}`,
      `- VLAN ID: ${subnet.vlanId ?? 'Not documented'}`,
      `- Capacity: ${subnet.capacity}`,
      `- Used: ${subnet.used}`,
      `- Reserved: ${subnet.reserved}`,
      `- Available: ${subnet.available}`,
      `- Unknown: ${subnet.unknown}`,
      `- Conflicts: ${subnet.conflict}`,
      `- Outside IP records: ${subnet.outsideIpIds.length ? subnet.outsideIpIds.map((id) => data.ipAddressRecords?.find((record) => record.id === id)?.ipAddress ?? id).join(', ') : 'None'}`,
    ].join('\n')).join('\n\n')
    : '- No subnets documented.'
  const duplicateLines = report.duplicateVlans.length
    ? report.duplicateVlans.map((item) => `- VLAN ${item.vlanId}: ${item.names.join(', ')}`).join('\n')
    : '- No duplicate VLAN IDs documented.'
  const vlanGapLines = report.vlansWithoutSubnet.length
    ? report.vlansWithoutSubnet.map((item) => `- ${item.name}: VLAN ${item.vlanId} has no matching documented subnet.`).join('\n')
    : '- No VLANs without a documented subnet.'
  const orphanedLines = report.orphanedIpRecords.length
    ? report.orphanedIpRecords.map((item) => `- ${item.ipAddress} (${item.status})`).join('\n')
    : '- No IP records without a valid subnet.'
  return [
    '## Subnet Capacity',
    subnetLines,
    '',
    '## Duplicate VLAN IDs',
    duplicateLines,
    '',
    '## VLANs Without Subnets',
    vlanGapLines,
    '',
    '## IP Records Without Valid Subnet',
    orphanedLines,
  ].join('\n')
}

export function reviewableEntities(data: LocalFirstData) {
  return [
    ...data.workspaces,
    ...data.sites,
    ...data.locations,
    ...data.users,
    ...data.assets,
    ...data.services,
    ...data.procedures,
    ...data.knownIssues,
    ...data.vendors,
    ...data.licenses,
    ...data.contracts,
    ...data.networkObjects,
    ...(data.ipAddressRecords ?? []),
  ]
}

export function missingList(data: LocalFirstData, workspaceId: string, assetIds?: string[], serviceIds?: string[], procedureIds?: string[]) {
  const items = buildMissingInformation(data, workspaceId).filter((item) =>
    (!assetIds || item.objectType !== 'Asset' || assetIds.includes(item.objectId))
    && (!serviceIds || item.objectType !== 'Service' || serviceIds.includes(item.objectId))
    && (!procedureIds || item.objectType !== 'Procedure' || procedureIds.includes(item.objectId)),
  )
  return items.map((item) => `- [${item.severity}] ${item.objectType} ${item.objectName}: ${item.field}. Impact: ${item.impact} Suggested action: ${item.suggestedAction}`).join('\n') || '- No missing information documented.'
}

export function missingSummary(items: ReturnType<typeof buildMissingInformation>) {
  const critical = items.filter((item) => item.severity === 'critical').length
  const important = items.filter((item) => item.severity === 'important').length
  const low = items.filter((item) => item.severity === 'low').length
  return `Critical: ${critical}\nImportant: ${important}\nLow: ${low}\nTotal: ${items.length}`
}

export function missingFor(items: ReturnType<typeof buildMissingInformation>, type: ReturnType<typeof buildMissingInformation>[number]['objectType']) {
  return items.filter((item) => item.objectType === type).map((item) => `- ${item.objectName}: ${item.field} (${item.severity})`).join('\n') || `- No ${type.toLowerCase()} missing information.`
}

export function handoverNotes(data: LocalFirstData, workspaceId: string, assets = data.assets, services = data.services, procedures = data.procedures, issues = data.knownIssues) {
  const openCaptures = data.captureNotes.filter((note) => note.workspaceId === workspaceId && isActiveCaptureStatus(note.status) && !note.archivedAt)
  return [
    '## Handover summary',
    `- Assets in scope: ${assets.length}`,
    `- Services in scope: ${services.length}`,
    `- Procedures in scope: ${procedures.length}`,
    `- Known issues in scope: ${issues.length}`,
    `- Missing information items: ${buildMissingInformation(data, workspaceId).length}`,
    `- Open capture notes: ${openCaptures.length}`,
    '',
    '## Recommended handover flow',
    '- Review critical services and related assets.',
    '- Confirm unresolved known issues and available workarounds.',
    '- Close or defer missing information items before external handover.',
    '',
    '## Open Capture Notes / Unprocessed Knowledge',
    openCaptures.map((note) => `- ${note.title ? `${note.title}: ` : ''}${note.rawText}`).join('\n') || '- No open capture notes.',
  ].join('\n')
}

export function attachmentList(attachments: Attachment[]) {
  return attachments.map((attachment) => [
    `## ${attachment.fileName}`,
    `- Category: ${attachmentCategoryLabel(attachment.category)}`,
    `- Linked object: ${attachment.linkedObjectType} ${attachment.linkedObjectId}`,
    `- Description: ${attachment.description || 'No description documented.'}`,
    `- File size: ${formatAttachmentSize(attachment.fileSize)}`,
    `- Stored in ZIP: ${attachment.blobDataUrl || attachment.storageRef ? 'yes, when local blob data is available under /attachments/' : 'metadata only; local blob data unavailable'}`,
  ].join('\n')).join('\n\n') || '- No evidence attached yet.'
}

export function buildAttachmentFiles(attachments: Attachment[]): DocumentationPackBinaryFile[] {
  return attachments.flatMap((attachment) => {
    if (!attachment.blobDataUrl) return []
    const bytes = dataUrlToBytes(attachment.blobDataUrl)
    if (!bytes) return []
    return [{
      name: `attachments/${safeAttachmentFileName(attachment.id)}_${safeAttachmentFileName(attachment.fileName)}`,
      bytes,
    }]
  })
}

export async function buildStoredAttachmentFiles(attachments: Attachment[]): Promise<DocumentationPackBinaryFile[]> {
  const files: DocumentationPackBinaryFile[] = []
  for (const attachment of attachments) {
    const dataUrl = await loadAttachmentBlobDataUrl(attachment).catch(() => undefined)
    if (!dataUrl) continue
    const bytes = dataUrlToBytes(dataUrl)
    if (!bytes) continue
    files.push({
      name: `attachments/${safeAttachmentFileName(attachment.id)}_${safeAttachmentFileName(attachment.fileName)}`,
      bytes,
    })
  }
  return files
}

export function formatAttachmentSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${Math.round(size / 1024)} KB`
  return `${size} B`
}

export function getScopeLabel(data: LocalFirstData, workspace: Workspace, options: DocumentationPackOptions) {
  if (options.packType === 'site-handover') {
    const site = data.sites.find((item) => item.id === options.siteId)
    return `Site: ${site?.name ?? 'Unselected site'} (${workspace.name})`
  }
  if (options.packType === 'service-runbook') {
    const service = data.services.find((item) => item.id === options.serviceId)
    return `Service: ${service?.name ?? 'Unselected service'} (${workspace.name})`
  }
  if (options.packType === 'missing-information') return `Missing information: ${workspace.name}`
  return `Full workspace: ${workspace.name}`
}

export function md(name: string, content: string): DocumentationPackFile {
  return { name, content, type: 'markdown' }
}

export function defaultIncludeSettings(): DocumentationPackIncludeSettings {
  return {
    includeAssets: true,
    includeServices: true,
    includeKnownIssues: true,
    includeAttachmentsMetadata: true,
    includeNetwork: true,
    includeVendorsLicensesContracts: true,
    includeMissingInfo: true,
    includeReviewLifecycle: true,
  }
}

export function savedDocumentsList(documents: Document[], versions: DocumentVersion[]) {
  return documents.length
    ? documents.map((document) => {
      const documentVersions = versions
        .filter((version) => version.documentId === document.id)
        .sort((left, right) => right.versionNumber - left.versionNumber)
      const latest = documentVersions[0]
      return [
        `- ${document.title} (${document.documentType}, ${document.scopeType}) - generated ${document.generatedAt}`,
        `  - Versions: ${documentVersions.length || 1}`,
        `  - Current version: v${latest?.versionNumber ?? 1}`,
        `  - Last version saved: ${latest?.createdAt ?? document.updatedAt ?? document.generatedAt}`,
      ].join('\n')
    }).join('\n')
    : '- No saved document previews yet.'
}

export function packHistoryList(packExports: PackExport[]) {
  return packExports.length
    ? packExports.map((packExport) => `- ${packExport.title} (${packExport.packType}) - ${packExport.fileNames.length} files - generated ${packExport.generatedAt}`).join('\n')
    : '- No pack exports recorded yet.'
}

export function tagOverviewList(tags: Tag[]) {
  return tags.length
    ? tags.map((tag) => [
      `## ${tag.name}`,
      `- Variant: ${tag.variant ?? tag.color ?? 'default'}`,
      `- Description: ${tag.description || 'No description documented.'}`,
      `- Archived: ${tag.archivedAt ? 'yes' : 'no'}`,
    ].join('\n')).join('\n\n')
    : '- No tags documented.'
}

export function savedViewOverviewList(savedViews: SavedView[], tags: Tag[]) {
  return savedViews.length
    ? savedViews.map((view) => [
      `## ${view.name}`,
      `- Description: ${view.description || 'No description documented.'}`,
      `- Query: ${view.filters.query || 'Any'}`,
      `- Object types: ${view.filters.objectTypes?.join(', ') || 'Any'}`,
      `- Tags: ${tagNames(view.filters.tagIds, tags)}`,
      `- Archived filter: ${view.filters.archived || 'active'}`,
      `- Sort: ${view.sort || 'default'}`,
    ].join('\n')).join('\n\n')
    : '- No saved views documented.'
}

export function procedureRunList(runs: ProcedureRun[]) {
  return runs.length
    ? runs
      .sort((left, right) => Date.parse(right.startedAt) - Date.parse(left.startedAt))
      .map((run) => {
        const done = run.steps.filter((step) => step.status === 'done').length
        const failed = run.steps.filter((step) => step.status === 'failed').length
        const skipped = run.steps.filter((step) => step.status === 'skipped').length
        const pending = run.steps.filter((step) => step.status === 'pending').length
        return [
          `## ${run.procedureTitle}`,
          `- Status: ${run.status}`,
          `- Started: ${run.startedAt}`,
          `- Completed: ${run.completedAt ?? 'Not completed'}`,
          `- Step summary: ${done} done, ${pending} pending, ${skipped} skipped, ${failed} failed`,
          `- Verification: ${run.verificationNotes || 'No verification notes captured.'}`,
        ].join('\n')
      }).join('\n\n')
    : '- No procedure runs captured yet.'
}

export function commandLibraryList(data: LocalFirstData, snippets: CommandSnippet[]) {
  return commandSnippetList(data, snippets)
}

export function names<T extends { id: string }>(ids: string[], items: T[], primary = 'name', fallback?: string) {
  return ids.map((id) => {
    const item = items.find((candidate) => candidate.id === id)
    if (!item) return id
    const fields = item as Record<string, unknown>
    return String(fields[primary] ?? (fallback ? fields[fallback] : '') ?? id)
  }).join(', ') || 'None'
}

export function tagNames(ids: string[] = [], tags: Tag[] = []) {
  if (!ids.length) return 'None'
  return ids.map((id) => tags.find((tag) => tag.id === id)?.name ?? id).join(', ')
}

export function costLines(item: { costEstimate?: number; currency?: string; billingCycle?: string; costCenter?: string; budgetOwner?: string }) {
  return [
    `- Cost estimate: ${item.costEstimate !== undefined ? `${item.currency || 'Currency not set'} ${item.costEstimate}` : 'Not documented'}`,
    `- Billing cycle: ${item.billingCycle || 'Not documented'}`,
    `- Cost center: ${item.costCenter || 'Not documented'}`,
    `- Budget owner: ${item.budgetOwner || 'Not documented'}`,
  ].join('\n')
}

export function vendorSupportLines(vendor: Vendor) {
  return [
    `- Support contact: ${vendor.supportContactName || 'Not documented'}`,
    `- Support role: ${vendor.supportContactRole || 'Not documented'}`,
    `- Support hours: ${vendor.supportHours || 'Not documented'}`,
    `- Escalation path: ${vendor.escalationPath || 'Not documented'}`,
  ].join('\n')
}

export function contractEscalationLines(contract: Contract) {
  return [
    `- Escalation contact: ${contract.escalationContactName || 'Not documented'}`,
    `- Escalation email: ${contract.escalationContactEmail || 'Not documented'}`,
    `- Escalation phone: ${contract.escalationContactPhone || 'Not documented'}`,
    `- Escalation window: ${contract.escalationWindow || 'Not documented'}`,
    `- Escalation instructions: ${contract.escalationInstructions || 'Not documented'}`,
  ].join('\n')
}

export function contractDocumentLines(data: LocalFirstData, contract: Contract) {
  const status = buildContractDocumentStatus(contract, data)
  return [
    `- Document status: ${status.label}`,
    `- Document files: ${status.fileNames.join(', ') || 'None linked'}`,
  ].join('\n')
}

export function serviceEscalationLines(service: Service) {
  return [
    `- Escalation owner: ${service.escalationOwner || 'Not documented'}`,
    `- Escalation email: ${service.escalationEmail || 'Not documented'}`,
    `- Escalation phone: ${service.escalationPhone || 'Not documented'}`,
    `- Escalation hours: ${service.escalationHours || 'Not documented'}`,
  ].join('\n')
}

export function reviewLines(item: { reviewStatus?: ReviewStatus; lastReviewedAt?: string; nextReviewAt?: string; updatedAt?: string }) {
  const state = getReviewState({ ...item, id: 'pack-item' })
  const status = reviewStatusFromState({ ...item, id: 'pack-item' })
  const note = status === 'stale'
    ? '- Review note: documentation is stale or overdue'
    : state.category === 'never_reviewed'
      ? '- Review note: documentation has never been reviewed'
      : state.category === 'recently_changed'
        ? '- Review note: recently updated after last review'
        : '- Review note: within review window'
  return [
    `- Review status: ${status}`,
    `- Last reviewed: ${item.lastReviewedAt || 'Never'}`,
    `- Next review due: ${item.nextReviewAt || 'Not scheduled'}`,
    `- Updated at: ${item.updatedAt || 'Unknown'}`,
    note,
  ].join('\n')
}

export function safeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

export function safeAttachmentFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'attachment'
}
