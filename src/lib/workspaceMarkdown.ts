import type { Attachment, Contract, NetworkObject, Vendor } from '../types'
import type { InfraData } from '../types/dataContracts'
import { attachmentCategoryLabel, filterAttachmentsForObject } from './attachments'
import { isActiveCaptureStatus } from './capture'
import { getReviewState, reviewStatusFromState, type ReviewableEntity } from './lifecycle'
import { buildNetworkMissingInformation, buildNetworkOverview, buildPatchPanelMapping, buildRackLayout, buildSubnetUsageReport, buildSwitchPortMatrix } from './networkReports'
import { ipAddressRecordsForWorkspace, networkObjectsForWorkspace } from './networkSelectors'
import { networkTypeLabel } from './networkUtils'
import { procedureStepsMarkdown } from './procedures'
import { buildContractDocumentStatus, buildRenewalItems, contractTypeLabel, licenseTypeLabel, vendorTypeLabel } from './vendors'
import { buildMissingInformation } from './workspaceMissingInformation'
import { byWorkspace, getLocationName, getSiteName, getWorkspace } from './workspaceSelectors'
import { assetRackPosition, formatAttachmentSize, lines, names } from './workspaceFormatting'
import type { DocumentOptions } from './workspaceTypes'

function reviewMarkdown(entity: ReviewableEntity) {
  const state = getReviewState(entity)
  const status = reviewStatusFromState(entity)
  return [
    '',
    '## Review Metadata',
    `- Review status: ${status}`,
    `- Last reviewed: ${entity.lastReviewedAt || 'Never'}`,
    `- Next review due: ${entity.nextReviewAt || 'Not scheduled'}`,
    `- Updated at: ${entity.updatedAt || 'Unknown'}`,
    `- Review note: ${state.note}`,
  ]
}

function costMarkdownRows(item: { costEstimate?: number; currency?: string; billingCycle?: string; costCenter?: string; budgetOwner?: string }) {
  return [
    `| Cost estimate | ${item.costEstimate !== undefined ? `${item.currency || 'Currency not set'} ${item.costEstimate}` : 'Not documented'} |`,
    `| Billing cycle | ${item.billingCycle || 'Not documented'} |`,
    `| Cost center | ${item.costCenter || 'Not documented'} |`,
    `| Budget owner | ${item.budgetOwner || 'Not documented'} |`,
  ]
}

function vendorSupportMarkdownRows(vendor: Vendor) {
  return [
    `| Support contact | ${vendor.supportContactName || 'Not documented'} |`,
    `| Support role | ${vendor.supportContactRole || 'Not documented'} |`,
    `| Support hours | ${vendor.supportHours || 'Not documented'} |`,
    `| Escalation path | ${vendor.escalationPath || 'Not documented'} |`,
  ]
}

function contractEscalationMarkdownRows(contract: Contract) {
  return [
    `| Escalation contact | ${contract.escalationContactName || 'Not documented'} |`,
    `| Escalation email | ${contract.escalationContactEmail || 'Not documented'} |`,
    `| Escalation phone | ${contract.escalationContactPhone || 'Not documented'} |`,
    `| Escalation window | ${contract.escalationWindow || 'Not documented'} |`,
    `| Escalation instructions | ${contract.escalationInstructions || 'Not documented'} |`,
  ]
}

function supportContactReportMarkdown(vendors: Vendor[], contracts: Contract[], services: InfraData['services'], data: InfraData) {
  return [
    '## Support Contact Report',
    '',
    '### Vendor Support Contacts',
    vendors.length
      ? [
          '| Vendor | Contact | Role | Hours | Email / Phone | Escalation path |',
          '| --- | --- | --- | --- | --- | --- |',
          ...vendors.map((vendor) => `| ${vendor.name} | ${vendor.supportContactName || 'Not documented'} | ${vendor.supportContactRole || 'Not documented'} | ${vendor.supportHours || 'Not documented'} | ${vendor.supportEmail || vendor.supportPhone || 'Not documented'} | ${vendor.escalationPath || 'Not documented'} |`),
        ].join('\n')
      : '- No vendor support contacts documented.',
    '',
    '### Contract Escalation Contacts',
    contracts.length
      ? [
          '| Contract | Vendor | Contact | Email / Phone | Window | Instructions |',
          '| --- | --- | --- | --- | --- | --- |',
          ...contracts.map((contract) => `| ${contract.name} | ${data.vendors.find((vendor) => vendor.id === contract.vendorId)?.name ?? 'Not linked'} | ${contract.escalationContactName || 'Not documented'} | ${contract.escalationContactEmail || contract.escalationContactPhone || 'Not documented'} | ${contract.escalationWindow || 'Not documented'} | ${contract.escalationInstructions || 'Not documented'} |`),
        ].join('\n')
      : '- No contract escalation contacts documented.',
    '',
    '### Service Escalation Matrix',
    services.length
      ? [
          '| Service | Criticality | Owner | Escalation owner | Email / Phone | Hours |',
          '| --- | --- | --- | --- | --- | --- |',
          ...services.map((service) => `| ${service.name} | ${service.criticality} | ${service.owner || 'Not documented'} | ${service.escalationOwner || 'Not documented'} | ${service.escalationEmail || service.escalationPhone || 'Not documented'} | ${service.escalationHours || 'Not documented'} |`),
        ].join('\n')
      : '- No services documented.',
  ].join('\n')
}

function attachmentMarkdown(data: InfraData, workspaceId: string, linkedObjectType: Attachment['linkedObjectType'], linkedObjectId: string) {
  const attachments = filterAttachmentsForObject({ attachments: data.attachments ?? [] }, workspaceId, linkedObjectType, linkedObjectId)
  return [
    '',
    '## Attachments / Evidence',
    attachments.length
      ? attachments.map((attachment) => `- ${attachment.fileName} (${attachmentCategoryLabel(attachment.category)}, ${formatAttachmentSize(attachment.fileSize)}): ${attachment.description || 'No description documented.'}`).join('\n')
      : '- No evidence attached yet.',
  ]
}

export function buildDocumentMarkdown(data: InfraData, options: DocumentOptions) {
  const workspace = getWorkspace(data, options.workspaceId)
  if (!workspace) return '# Workspace not found'

  const generatedAt = new Date().toISOString()
  const assets = byWorkspace(data.assets, options.workspaceId)
  const services = byWorkspace(data.services, options.workspaceId)
  const procedures = byWorkspace(data.procedures, options.workspaceId)
  const issues = byWorkspace(data.knownIssues, options.workspaceId)
  const vendors = byWorkspace(data.vendors ?? [], options.workspaceId)
  const licenses = byWorkspace(data.licenses ?? [], options.workspaceId)
  const contracts = byWorkspace(data.contracts ?? [], options.workspaceId)
  const networkObjects = networkObjectsForWorkspace(data, options.workspaceId)
  const renewalItems = buildRenewalItems(data, options.workspaceId, generatedAt)
  const captureNotes = byWorkspace(data.captureNotes ?? [], options.workspaceId)
  const missing = buildMissingInformation(data, options.workspaceId)

  const scopeLabel = `${options.scope}${options.scopeId ? ` / ${options.scopeId}` : ''}`
  const header = [
    `# ${workspace.name} - ${options.documentType}`,
    '',
    `Workspace: ${workspace.name}`,
    `Scope: ${scopeLabel}`,
    `Document type: ${options.documentType}`,
    `Detail level: ${options.detailLevel}`,
    `Generated at: ${generatedAt}`,
    '',
    '> This document uses only data from the active InfraBinder workspace.',
  ]

  const scopedAsset = options.scope === 'asset' ? assets.find((asset) => asset.id === options.scopeId) ?? assets[0] : assets[0]
  const scopedService = options.scope === 'service' ? services.find((service) => service.id === options.scopeId) ?? services[0] : services[0]
  const scopedProcedure = options.scope === 'procedure' ? procedures.find((procedure) => procedure.id === options.scopeId) ?? procedures[0] : procedures[0]
  const scopedVendor = options.scope === 'vendor' ? vendors.find((vendor) => vendor.id === options.scopeId) ?? vendors[0] : vendors[0]
  const scopedLicense = options.scope === 'license' ? licenses.find((license) => license.id === options.scopeId) ?? licenses[0] : licenses[0]
  const scopedContract = options.scope === 'contract' ? contracts.find((contract) => contract.id === options.scopeId) ?? contracts[0] : contracts[0]
  const scopedSite = options.scope === 'site' ? byWorkspace(data.sites, options.workspaceId).find((site) => site.id === options.scopeId) ?? byWorkspace(data.sites, options.workspaceId)[0] : byWorkspace(data.sites, options.workspaceId)[0]
  const scopedLocation = options.scope === 'location' ? byWorkspace(data.locations, options.workspaceId).find((location) => location.id === options.scopeId) ?? byWorkspace(data.locations, options.workspaceId)[0] : byWorkspace(data.locations, options.workspaceId)[0]

  const body: string[] = []

  if (options.documentType === 'network overview') {
    body.push('', '## Network Overview', '', networkOverviewMarkdown(data, options.workspaceId))
  } else if (options.documentType === 'vlan/subnet overview') {
    body.push('', '## VLAN and Subnet Overview', '', networkListMarkdown(data, networkObjects.filter((item) => item.networkType === 'vlan' || item.networkType === 'subnet' || item.networkType === 'dhcp_scope')))
  } else if (options.documentType === 'switch port summary') {
    body.push(
      '',
      '## Switch Port Summary',
      '',
      switchPortMatrixMarkdown(data, options.workspaceId),
      '',
      patchPanelMappingMarkdown(data, options.workspaceId),
      '',
      networkListMarkdown(data, networkObjects.filter((item) => item.networkType === 'switch' || item.networkType === 'switch_port' || item.networkType === 'patch_panel' || item.networkType === 'patch_port')),
    )
  } else if (options.documentType === 'wifi/ap overview') {
    body.push('', '## WiFi and Access Point Overview', '', networkListMarkdown(data, networkObjects.filter((item) => item.networkType === 'access_point' || item.networkType === 'ssid')))
  } else if (options.documentType === 'firewall/internet summary') {
    body.push('', '## Firewall and Internet Summary', '', networkListMarkdown(data, networkObjects.filter((item) => item.networkType === 'firewall' || item.networkType === 'internet_line')))
  } else if (options.documentType === 'network missing information report') {
    const networkMissing = buildNetworkMissingInformation(data, options.workspaceId)
    body.push(
      '',
      '## Network Missing Information Report',
      '',
      networkMissing.length ? networkMissing.map((item) => `- [${item.severity}] ${item.objectName}: ${item.field} - ${item.suggestedAction}`).join('\n') : '- No network documentation gaps.',
    )
  } else if (options.documentType === 'renewal report') {
    body.push(
      '',
      '## Renewal Report',
      '',
      renewalItems.length
        ? [
            '| Type | Name | Vendor | Renewal status | Date | Attachment status |',
            '| --- | --- | --- | --- | --- | --- |',
            ...renewalItems.map((item) => {
              const attachmentStatus = item.objectType === 'Contract'
                ? buildContractDocumentStatus(contracts.find((contract) => contract.id === item.objectId)!, data, generatedAt).label
                : 'n/a'
              return `| ${item.objectType} | ${item.objectName} | ${item.vendorName} | ${item.label} | ${item.date || 'Not scheduled'} | ${attachmentStatus} |`
            }),
          ].join('\n')
        : 'No renewal dates documented yet.',
      '',
      '## Recommended Next Actions',
      renewalItems.filter((item) => item.state === 'expired' || item.state === 'within_30' || item.state === 'within_90').length
        ? lines(renewalItems.filter((item) => item.state === 'expired' || item.state === 'within_30' || item.state === 'within_90').map((item) => `${item.objectName}: ${item.label}. Confirm ownership, renewal scope and commercial contact.`))
        : '- No immediate renewal action required.',
    )
  } else if (options.documentType === 'support contact report') {
    body.push(
      '',
      supportContactReportMarkdown(vendors, contracts, services, data),
    )
  } else if (options.documentType === 'workspace vendor/license overview') {
    body.push(
      '',
      '## Vendor and License Overview',
      '',
      `Vendors: ${vendors.length}`,
      `Licenses: ${licenses.length}`,
      `Contracts: ${contracts.length}`,
      '',
      '## Vendors',
      vendors.length ? lines(vendors.map((vendor) => `${vendor.name} (${vendorTypeLabel(vendor.vendorType)}) - ${vendor.supportEmail || vendor.supportPhone || 'support contact missing'}`)) : '- No vendors documented',
      '',
      '## Licenses',
      licenses.length ? lines(licenses.map((license) => `${license.name} - ${licenseTypeLabel(license.licenseType)} - renewal ${license.renewalDate || license.expiryDate || 'not scheduled'}`)) : '- No licenses documented',
      '',
      '## Contracts',
      contracts.length ? lines(contracts.map((contract) => `${contract.name} - ${contractTypeLabel(contract.contractType)} - renewal ${contract.renewalDate || contract.endDate || 'not scheduled'}`)) : '- No contracts documented',
    )
  } else if (options.documentType === 'vendor summary' && scopedVendor) {
    body.push(
      '',
      `## Vendor: ${scopedVendor.name}`,
      '',
      `| Field | Value |`,
      `| --- | --- |`,
      `| Type | ${vendorTypeLabel(scopedVendor.vendorType)} |`,
      `| Website | ${scopedVendor.website || 'Missing'} |`,
      `| Support URL | ${scopedVendor.supportUrl || 'Missing'} |`,
      `| Support email | ${scopedVendor.supportEmail || 'Missing'} |`,
      `| Support phone | ${scopedVendor.supportPhone || 'Missing'} |`,
      ...vendorSupportMarkdownRows(scopedVendor),
      `| Account reference | ${scopedVendor.accountReference || 'Missing'} |`,
      `| Credential location | ${scopedVendor.credentialLocation || 'Missing reference'} |`,
      ...costMarkdownRows(scopedVendor),
      ...reviewMarkdown(scopedVendor),
      ...attachmentMarkdown(data, options.workspaceId, 'vendor', scopedVendor.id),
      '',
      '## Linked Assets and Services',
      scopedVendor.linkedAssetIds.length ? lines(scopedVendor.linkedAssetIds.map((id) => data.assets.find((asset) => asset.id === id)?.name ?? id)) : '- No assets linked',
      scopedVendor.linkedServiceIds.length ? lines(scopedVendor.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id)) : '- No services linked',
      '',
      '## Notes',
      scopedVendor.notes || 'No vendor notes documented.',
    )
  } else if (options.documentType === 'license summary' && scopedLicense) {
    body.push(
      '',
      `## License: ${scopedLicense.name}`,
      '',
      `| Field | Value |`,
      `| --- | --- |`,
      `| Product | ${scopedLicense.productName || 'Missing'} |`,
      `| Type | ${licenseTypeLabel(scopedLicense.licenseType)} |`,
      `| Vendor | ${vendors.find((vendor) => vendor.id === scopedLicense.vendorId)?.name ?? 'Missing'} |`,
      `| Seats | ${scopedLicense.seatCount || 'Not seat based'} |`,
      `| Renewal date | ${scopedLicense.renewalDate || 'Not scheduled'} |`,
      `| Expiry date | ${scopedLicense.expiryDate || 'Not documented'} |`,
      `| Portal | ${scopedLicense.portalUrl || 'Missing'} |`,
      `| License location | ${scopedLicense.licenseLocation || 'Missing reference'} |`,
      ...costMarkdownRows(scopedLicense),
      ...reviewMarkdown(scopedLicense),
      ...attachmentMarkdown(data, options.workspaceId, 'license', scopedLicense.id),
      '',
      '## Scope',
      scopedLicense.assignedUserIds.length ? lines(scopedLicense.assignedUserIds.map((id) => data.users.find((user) => user.id === id)?.displayName ?? id)) : '- No assigned users linked',
      scopedLicense.linkedServiceIds.length ? lines(scopedLicense.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id)) : '- No services linked',
      '',
      '## Notes',
      scopedLicense.notes || 'No license notes documented. Do not store license keys in InfraBinder.',
    )
  } else if (options.documentType === 'contract summary' && scopedContract) {
    body.push(
      '',
      `## Contract: ${scopedContract.name}`,
      '',
      `| Field | Value |`,
      `| --- | --- |`,
      `| Type | ${contractTypeLabel(scopedContract.contractType)} |`,
      `| Vendor | ${vendors.find((vendor) => vendor.id === scopedContract.vendorId)?.name ?? 'Missing'} |`,
      `| Start | ${scopedContract.startDate || 'Missing'} |`,
      `| End | ${scopedContract.endDate || 'Missing'} |`,
      `| Renewal | ${scopedContract.renewalDate || 'Not scheduled'} |`,
      `| Support level | ${scopedContract.supportLevel || 'Missing'} |`,
      ...contractEscalationMarkdownRows(scopedContract),
      ...costMarkdownRows(scopedContract),
      ...reviewMarkdown(scopedContract),
      ...attachmentMarkdown(data, options.workspaceId, 'contract', scopedContract.id),
      '',
      '## SLA Notes',
      scopedContract.slaNotes || 'No SLA notes documented.',
      '',
      '## Linked Services',
      scopedContract.linkedServiceIds.length ? lines(scopedContract.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id)) : '- No services linked',
    )
  } else if (options.documentType === 'site handover' && scopedSite) {
    const siteLocations = byWorkspace(data.locations, options.workspaceId).filter((location) => location.siteId === scopedSite.id)
    const locationIds = siteLocations.map((location) => location.id)
    const siteAssets = assets.filter((asset) => asset.siteId === scopedSite.id || locationIds.includes(asset.locationId) || (scopedSite.assetIds ?? []).includes(asset.id))
    const siteAssetIds = siteAssets.map((asset) => asset.id)
    const siteServices = services.filter((service) => service.assetIds.some((id) => siteAssetIds.includes(id)) || (scopedSite.serviceIds ?? []).includes(service.id))
    const siteServiceIds = siteServices.map((service) => service.id)
    const siteIssues = issues.filter((issue) => issue.linkedObjectIds.some((id) => siteAssetIds.includes(id) || locationIds.includes(id) || siteServiceIds.includes(id)))
    const siteProcedures = procedures.filter((procedure) => procedure.relatedAssetIds.some((id) => siteAssetIds.includes(id)) || procedure.relatedServiceIds.some((id) => siteServiceIds.includes(id)))

    body.push(
      '',
      `## Site: ${scopedSite.name}`,
      '',
      `| Field | Value |`,
      `| --- | --- |`,
      `| Type | ${scopedSite.type} |`,
      `| Address | ${scopedSite.address || 'Missing'} |`,
      `| Primary contact | ${scopedSite.primaryContact || 'Missing'} |`,
      `| Quality | ${scopedSite.qualityScore ?? 0}% |`,
      ...reviewMarkdown(scopedSite),
      ...attachmentMarkdown(data, options.workspaceId, 'site', scopedSite.id),
      '',
      '## Locations',
      siteLocations.length ? lines(siteLocations.map((location) => `${location.name} - ${location.type || 'type missing'}${location.floor ? `, floor ${location.floor}` : ''}${location.room ? `, room ${location.room}` : ''}`)) : '- No locations documented',
      '',
      '## Linked Assets',
      siteAssets.length ? lines(siteAssets.map((asset) => `${asset.name} (${asset.assetType})`)) : '- No assets linked',
      '',
      '## Linked Services',
      siteServices.length ? lines(siteServices.map((service) => `${service.name} (${service.criticality})`)) : '- No services linked',
    )
    if (options.includeKnownIssues) body.push('', '## Known Issues', siteIssues.length ? lines(siteIssues.map((issue) => `${issue.title}: ${issue.impact}`)) : '- None recorded')
    if (options.includeProcedures) body.push('', '## Procedures', siteProcedures.length ? lines(siteProcedures.map((procedure) => `${procedure.title}: ${procedure.purpose}`)) : '- None linked')
    if (options.includeMissingInfo) body.push('', '## Missing Information', missing.filter((item) => item.objectId === scopedSite.id || siteLocations.some((location) => location.id === item.objectId)).length ? lines(missing.filter((item) => item.objectId === scopedSite.id || siteLocations.some((location) => location.id === item.objectId)).map((item) => `${item.objectName}: ${item.field}`)) : '- No site/location gaps')
  } else if (options.documentType === 'location overview' && scopedLocation) {
    const locationAssets = assets.filter((asset) => asset.locationId === scopedLocation.id || (scopedLocation.assetIds ?? []).includes(asset.id))
    const locationAssetIds = locationAssets.map((asset) => asset.id)
    const locationServices = services.filter((service) => service.assetIds.some((id) => locationAssetIds.includes(id)) || (scopedLocation.serviceIds ?? []).includes(service.id))
    const locationServiceIds = locationServices.map((service) => service.id)
    const locationIssues = issues.filter((issue) => issue.linkedObjectIds.some((id) => id === scopedLocation.id || locationAssetIds.includes(id) || locationServiceIds.includes(id)) || (scopedLocation.knownIssueIds ?? []).includes(issue.id))
    const locationProcedures = procedures.filter((procedure) => procedure.relatedAssetIds.some((id) => locationAssetIds.includes(id)) || procedure.relatedServiceIds.some((id) => locationServiceIds.includes(id)) || (scopedLocation.procedureIds ?? []).includes(procedure.id))

    body.push(
      '',
      `## Location: ${scopedLocation.name}`,
      '',
      `| Field | Value |`,
      `| --- | --- |`,
      `| Site | ${getSiteName(data, scopedLocation.siteId)} |`,
      `| Type | ${scopedLocation.type || 'Missing'} |`,
      `| Floor | ${scopedLocation.floor || 'Missing'} |`,
      `| Room | ${scopedLocation.room || 'Missing'} |`,
      `| Quality | ${scopedLocation.qualityScore ?? 0}% |`,
      ...reviewMarkdown(scopedLocation),
      ...attachmentMarkdown(data, options.workspaceId, 'location', scopedLocation.id),
      '',
      '## Notes',
      scopedLocation.notes || 'No location notes documented yet.',
      '',
      '## Linked Assets',
      locationAssets.length ? lines(locationAssets.map((asset) => `${asset.name} (${asset.assetType})`)) : '- No assets linked',
      '',
      '## Linked Services',
      locationServices.length ? lines(locationServices.map((service) => `${service.name} (${service.criticality})`)) : '- No services linked',
    )
    if (options.includeKnownIssues) body.push('', '## Known Issues', locationIssues.length ? lines(locationIssues.map((issue) => `${issue.title}: ${issue.impact}`)) : '- None recorded')
    if (options.includeProcedures) body.push('', '## Procedures', locationProcedures.length ? lines(locationProcedures.map((procedure) => `${procedure.title}: ${procedure.purpose}`)) : '- None linked')
    if (options.includeMissingInfo) body.push('', '## Missing Information', missing.filter((item) => item.objectId === scopedLocation.id).length ? lines(missing.filter((item) => item.objectId === scopedLocation.id).map((item) => `${item.field}: ${item.suggestedAction}`)) : '- No location gaps')
  } else if (options.documentType === 'asset fiche' && scopedAsset) {
    const relatedServices = scopedAsset.serviceIds.map((id) => services.find((service) => service.id === id)?.name ?? id)
    const relatedProcedures = scopedAsset.procedureIds.map((id) => procedures.find((procedure) => procedure.id === id)?.title ?? id)
    const relatedIssues = scopedAsset.knownIssueIds.map((id) => issues.find((issue) => issue.id === id)?.title ?? id)

    const siteName = getSiteName(data, scopedAsset.siteId)
    const locationName = getLocationName(data, scopedAsset.locationId)
    const rackPosition = assetRackPosition(data, scopedAsset.id)

    body.push(
      '',
      `## Asset: ${scopedAsset.name}`,
      '',
      `${scopedAsset.name} is documented as a ${scopedAsset.assetType.toLowerCase()} in ${siteName}, ${locationName}. This fiche is intended for support handover, troubleshooting context and documentation debt follow-up.`,
      '',
      `| Field | Value |`,
      `| --- | --- |`,
      `| Type | ${scopedAsset.assetType} |`,
      `| Brand / model | ${scopedAsset.brand} ${scopedAsset.model} |`,
      `| Site | ${siteName} |`,
      `| Location | ${locationName} |`,
      `| Rack position | ${rackPosition || 'Not documented'} |`,
      `| Status | ${scopedAsset.status.replaceAll('_', ' ')} |`,
      `| IP address | ${scopedAsset.ipAddress} |`,
      `| Asset tag | ${scopedAsset.assetTag} |`,
      `| Serial number | ${scopedAsset.serialNumber || 'Missing' } |`,
      `| Quality | ${scopedAsset.qualityScore}% |`,
      ...reviewMarkdown(scopedAsset),
      ...attachmentMarkdown(data, options.workspaceId, 'asset', scopedAsset.id),
    )
    if (options.includeRelations) {
      body.push(
        '',
        '## Relationship Overview',
        relatedServices.length ? lines(relatedServices.map((service) => `Service: ${service}`)) : '- No services linked',
        relatedProcedures.length ? lines(relatedProcedures.map((procedure) => `Procedure: ${procedure}`)) : '- No procedures linked',
        relatedIssues.length ? lines(relatedIssues.map((issue) => `Known issue: ${issue}`)) : '- No known issues linked',
      )
    }
    if (options.includeKnownIssues) {
      body.push(
        '',
        '## Known Issues',
        relatedIssues.length
          ? issues
              .filter((issue) => scopedAsset.knownIssueIds.includes(issue.id))
              .map((issue) => `- ${issue.title}: ${issue.impact} Workaround: ${issue.workaround}`)
              .join('\n')
          : '- None recorded',
      )
    }
    if (options.includeProcedures) {
      body.push(
        '',
        '## Linked Procedures',
        relatedProcedures.length
          ? procedures
              .filter((procedure) => scopedAsset.procedureIds.includes(procedure.id))
              .map((procedure) => `- ${procedure.title}: ${procedure.purpose} Verification: ${procedure.verification}`)
              .join('\n')
          : '- None linked',
      )
    }
    if (options.includeMissingInfo) {
      body.push(
        '',
        '## Missing Information Checklist',
        scopedAsset.missingFields.length ? scopedAsset.missingFields.map((field) => `- [ ] ${field} - add before external handover or vendor escalation.`).join('\n') : '- [x] No missing fields',
      )
    }
  } else if (options.documentType === 'service description' && scopedService) {
    body.push(
      '',
      `## Service: ${scopedService.name}`,
      '',
      scopedService.purpose,
      '',
      `Criticality: ${scopedService.criticality}`,
      `Owner: ${scopedService.owner}`,
      `Quality: ${scopedService.qualityScore}%`,
      ...reviewMarkdown(scopedService),
      ...attachmentMarkdown(data, options.workspaceId, 'service', scopedService.id),
      '',
      '## Dependencies',
      lines(scopedService.dependencies),
      '',
      '## Escalation Matrix',
      `| Field | Value |`,
      `| --- | --- |`,
      `| Escalation owner | ${scopedService.escalationOwner || 'Not documented'} |`,
      `| Escalation email | ${scopedService.escalationEmail || 'Not documented'} |`,
      `| Escalation phone | ${scopedService.escalationPhone || 'Not documented'} |`,
      `| Escalation hours | ${scopedService.escalationHours || 'Not documented'} |`,
      `| Escalation notes | ${scopedService.escalation || 'Not documented'} |`,
    )
    if (options.includeRelations) body.push('', '## Related Assets', lines(scopedService.assetIds.map((id) => assets.find((asset) => asset.id === id)?.name ?? id)))
    if (options.includeProcedures) body.push('', '## Procedures', lines(scopedService.procedureIds.map((id) => procedures.find((procedure) => procedure.id === id)?.title ?? id)))
    if (options.includeKnownIssues) body.push('', '## Known Issues', scopedService.knownIssueIds.length ? lines(scopedService.knownIssueIds.map((id) => issues.find((issue) => issue.id === id)?.title ?? id)) : '- None recorded')
    if (options.includeMissingInfo) body.push('', '## Missing Information', scopedService.missingFields.length ? lines(scopedService.missingFields) : '- No missing fields')
  } else if (options.documentType === 'procedure document' && scopedProcedure) {
    body.push(
      '',
      `## Procedure: ${scopedProcedure.title}`,
      '',
      scopedProcedure.purpose,
      ...reviewMarkdown(scopedProcedure),
      ...attachmentMarkdown(data, options.workspaceId, 'procedure', scopedProcedure.id),
      '',
      '## When to Use',
      scopedProcedure.whenToUse,
      '',
      '## Requirements',
      lines(scopedProcedure.requirements),
      '',
      '## Steps',
      procedureStepsMarkdown(scopedProcedure),
      '',
      '## Verification',
      scopedProcedure.verification,
      '',
      '## Escalation',
      scopedProcedure.escalation,
    )
  } else {
    body.push(
      '',
      '## Workspace Overview',
      '',
      `Support level: ${workspace.supportLevel}`,
      `Documentation quality: ${workspace.qualityScore}%`,
      `Sites: ${byWorkspace(data.sites, options.workspaceId).length}`,
      `Users: ${byWorkspace(data.users, options.workspaceId).length}`,
      `Assets: ${assets.length}`,
      `Services: ${services.length}`,
      `Vendors: ${vendors.length}`,
      `Licenses: ${licenses.length}`,
      `Contracts: ${contracts.length}`,
      ...reviewMarkdown(workspace),
      ...attachmentMarkdown(data, options.workspaceId, 'workspace', workspace.id),
      '',
      '## Services',
      lines(services.map((service) => `${service.name} (${service.criticality})`)),
      '',
      '## Vendors and Renewals',
      renewalItems.length ? lines(renewalItems.map((item) => `${item.objectName} (${item.objectType}) - ${item.label}${item.date ? ` on ${item.date}` : ''}`)) : '- No renewals documented',
      '',
      '## Critical Documentation Debt',
      lines(missing.filter((item) => item.severity === 'critical').map((item) => `${item.objectName}: ${item.field}`)),
      '',
      '## Known Issues',
      lines(issues.map((issue) => `${issue.title}: ${issue.impact}`)),
      '',
      '## Open Capture Notes / Unprocessed Knowledge',
      captureNotes.filter((note) => isActiveCaptureStatus(note.status)).length
        ? lines(captureNotes.filter((note) => isActiveCaptureStatus(note.status)).map((note) => `${note.title ? `${note.title}: ` : ''}${note.rawText}`))
        : '- No open capture notes',
    )
  }

  if (options.includeNetworkSummary) {
    body.push('', '## Network Summary', networkSummaryMarkdown(data, options.workspaceId))
  }

  return [...header, ...body].join('\n')
}

function networkOverviewMarkdown(data: InfraData, workspaceId: string) {
  const overview = buildNetworkOverview(data, workspaceId)
  return [
    `VLANs: ${overview.vlans}`,
    `Subnets: ${overview.subnets}`,
    `Switches: ${overview.switches}`,
    `Documented ports: ${overview.documentedPorts}`,
    `WiFi/AP records: ${overview.wifi}`,
    `Firewalls/internet lines: ${overview.firewallsAndInternet}`,
    `DNS/DHCP records: ${overview.dnsDhcp}`,
    `IP registry records: ${overview.ipRecords}`,
    `IP conflicts: ${overview.ipConflicts}`,
    `Network missing info: ${overview.missingInfo}`,
    '',
    '## VLANs and Subnets',
    networkListMarkdown(data, networkObjectsForWorkspace(data, workspaceId).filter((item) => item.networkType === 'vlan' || item.networkType === 'subnet' || item.networkType === 'dhcp_scope')),
    '',
    '## Switches and Ports',
    switchPortMatrixMarkdown(data, workspaceId),
    '',
    patchPanelMappingMarkdown(data, workspaceId),
    '',
    rackLayoutMarkdown(data, workspaceId),
    '',
    networkListMarkdown(data, networkObjectsForWorkspace(data, workspaceId).filter((item) => item.networkType === 'switch' || item.networkType === 'switch_port' || item.networkType === 'patch_panel' || item.networkType === 'patch_port')),
    '',
    '## WiFi and Access Points',
    networkListMarkdown(data, networkObjectsForWorkspace(data, workspaceId).filter((item) => item.networkType === 'access_point' || item.networkType === 'ssid')),
    '',
    '## Firewalls and Internet',
    networkListMarkdown(data, networkObjectsForWorkspace(data, workspaceId).filter((item) => item.networkType === 'firewall' || item.networkType === 'internet_line')),
    '',
    '## IP Address Registry',
    ipRegistryMarkdown(data, workspaceId),
    '',
    '## Subnet and VLAN Usage',
    subnetVlanUsageMarkdown(data, workspaceId),
  ].join('\n')
}

function networkSummaryMarkdown(data: InfraData, workspaceId: string) {
  const networkObjects = networkObjectsForWorkspace(data, workspaceId)
  return networkObjects.length
    ? lines(networkObjects.map((item) => `${item.name} (${networkTypeLabel(item.networkType)})${item.cidr ? ` - ${item.cidr}` : item.ipAddress ? ` - ${item.ipAddress}` : item.vlanId ? ` - VLAN ${item.vlanId}` : ''}`))
    : lines(data.assets.filter((asset) => asset.ipAddress && asset.ipAddress !== 'N/A').map((asset) => `${asset.name} - ${asset.ipAddress}`))
}

function switchPortMatrixMarkdown(data: InfraData, workspaceId: string) {
  const matrix = buildSwitchPortMatrix(data, workspaceId)
  if (!matrix.rows.length) return '### Switch Port Matrix\n- No switch ports documented.'
  return [
    '### Switch Port Matrix',
    '| Switch | Port | Status | VLAN | Patch panel | Location | Asset | Review | Missing info |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...matrix.rows.map((row) => `| ${row.switchName} | ${row.portLabel} | ${row.status} | ${row.vlanId ?? 'Not documented'} | ${row.patchPanelName || 'Not linked'} | ${row.locationNames.join(', ') || 'None linked'} | ${row.assetNames.join(', ') || 'None linked'} | ${row.reviewStatus} | ${row.missingInfo.join(', ') || 'None'} |`),
    '',
    '### Missing Port Labels / Relations',
    matrix.missingLabels.length ? matrix.missingLabels.map((row) => `- ${row.switchName} ${row.portLabel}: ${row.missingInfo.join(', ') || 'Missing port label'}`).join('\n') : '- No switch port label or relation gaps.',
  ].join('\n')
}

function patchPanelMappingMarkdown(data: InfraData, workspaceId: string) {
  const mapping = buildPatchPanelMapping(data, workspaceId)
  if (!mapping.rows.length) return '### Patch Panel Mapping\n- No patch panel ports documented.'
  return [
    '### Patch Panel Mapping',
    '| Patch panel | Patch port | Switch | Switch port | Location | Asset | Review | Missing info |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...mapping.rows.map((row) => `| ${row.patchPanelName} | ${row.patchPortLabel} | ${row.switchName} | ${row.switchPortLabel} | ${row.locationNames.join(', ') || 'None linked'} | ${row.assetNames.join(', ') || 'None linked'} | ${row.reviewStatus} | ${row.missingInfo.join(', ') || 'None'} |`),
    '',
    '### Missing Patch Labels / Physical Links',
    mapping.missingLabels.length ? mapping.missingLabels.map((row) => `- ${row.patchPanelName} ${row.patchPortLabel}: ${row.missingInfo.join(', ') || 'Missing patch port label'}`).join('\n') : '- No patch panel label or physical-link gaps.',
  ].join('\n')
}

function rackLayoutMarkdown(data: InfraData, workspaceId: string) {
  const layout = buildRackLayout(data, workspaceId)
  if (!layout.racks.length) return '### Rack Layout\n- No racks documented.'
  const rows = layout.units.length
    ? layout.units.map((unit) => `| ${unit.rackName} | U${unit.unit} | ${unit.assetName || unit.label || 'No asset linked'} | ${unit.assetType || 'Rack note'} | ${unit.notes || 'No notes'} |`)
    : ['| No rack units documented | - | - | - | Add unit positions for rack-mounted assets. |']
  const missing = layout.missingRackPositions.length
    ? layout.missingRackPositions.map((item) => `- ${item.objectName}: ${item.suggestedAction}`).join('\n')
    : '- No rack-mounted asset position gaps.'
  return [
    '### Rack Layout',
    '| Rack | Unit | Asset / label | Type | Notes |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '### Rack Position Gaps',
    missing,
  ].join('\n')
}

function networkListMarkdown(data: InfraData, items: NetworkObject[]) {
  return items.map((item) => [
    `### ${item.name}`,
    `- Type: ${networkTypeLabel(item.networkType)}`,
    `- Status: ${item.status}`,
    item.siteId ? `- Site: ${getSiteName(data, item.siteId)}` : '- Site: Not linked',
    item.locationId ? `- Location: ${getLocationName(data, item.locationId)}` : '- Location: Not linked',
    item.vlanId ? `- VLAN ID: ${item.vlanId}` : '',
    item.cidr ? `- CIDR: ${item.cidr}` : '',
    item.gateway ? `- Gateway: ${item.gateway}` : '',
    item.dnsName ? `- DNS name/zone: ${item.dnsName}` : '',
    item.ipAddress ? `- IP address: ${item.ipAddress}` : '',
    item.portLabel ? `- Port label: ${item.portLabel}` : '',
    item.parentNetworkObjectId ? `- Parent: ${data.networkObjects.find((parent) => parent.id === item.parentNetworkObjectId)?.name ?? item.parentNetworkObjectId}` : '',
    `- Assets: ${names(item.linkedAssetIds, data.assets)}`,
    `- Services: ${names(item.linkedServiceIds, data.services)}`,
    `- Vendors: ${names(item.linkedVendorIds, data.vendors)}`,
    `- Contracts: ${names(item.linkedContractIds, data.contracts)}`,
    ...reviewMarkdown(item),
    ...attachmentMarkdown(data, item.workspaceId, 'networkObject', item.id),
    item.description ? `- Description: ${item.description}` : '',
    item.notes ? `- Notes: ${item.notes}` : '',
  ].filter(Boolean).join('\n')).join('\n\n') || '- No network objects documented.'
}

function ipRegistryMarkdown(data: InfraData, workspaceId: string) {
  const records = ipAddressRecordsForWorkspace(data, workspaceId)
  return records.map((item) => [
    `### ${item.ipAddress}`,
    `- Status: ${item.status}`,
    item.subnetId ? `- Subnet: ${data.networkObjects.find((networkObject) => networkObject.id === item.subnetId)?.name ?? item.subnetId}` : '- Subnet: Not linked',
    item.linkedAssetId ? `- Asset: ${data.assets.find((asset) => asset.id === item.linkedAssetId)?.name ?? item.linkedAssetId}` : '- Asset: Not linked',
    item.linkedNetworkObjectId ? `- Network object: ${data.networkObjects.find((networkObject) => networkObject.id === item.linkedNetworkObjectId)?.name ?? item.linkedNetworkObjectId}` : '- Network object: Not linked',
    `- Services: ${names(item.linkedServiceIds, data.services)}`,
    ...reviewMarkdown(item),
    item.notes ? `- Notes: ${item.notes}` : '',
  ].filter(Boolean).join('\n')).join('\n\n') || '- No IP address registry records documented.'
}

function subnetVlanUsageMarkdown(data: InfraData, workspaceId: string) {
  const report = buildSubnetUsageReport(data, workspaceId)
  const subnets = report.subnets.length
    ? report.subnets.map((subnet) => [
      `### ${subnet.name}`,
      `- CIDR: ${subnet.cidr || 'Not documented'}`,
      `- VLAN ID: ${subnet.vlanId ?? 'Not documented'}`,
      `- Capacity: ${subnet.capacity}`,
      `- Used/reserved/available/unknown: ${subnet.used}/${subnet.reserved}/${subnet.available}/${subnet.unknown}`,
      `- Conflicts: ${subnet.conflict}`,
      `- Outside IP records: ${subnet.outsideIpIds.length ? subnet.outsideIpIds.map((id) => data.ipAddressRecords?.find((record) => record.id === id)?.ipAddress ?? id).join(', ') : 'None'}`,
    ].join('\n')).join('\n\n')
    : '- No subnets documented.'
  const duplicateVlans = report.duplicateVlans.length
    ? report.duplicateVlans.map((item) => `- VLAN ${item.vlanId}: ${item.names.join(', ')}`).join('\n')
    : '- No duplicate VLAN IDs documented.'
  const vlansWithoutSubnet = report.vlansWithoutSubnet.length
    ? report.vlansWithoutSubnet.map((item) => `- ${item.name}: VLAN ${item.vlanId} has no matching documented subnet.`).join('\n')
    : '- No VLANs without a documented subnet.'
  const orphaned = report.orphanedIpRecords.length
    ? report.orphanedIpRecords.map((record) => `- ${record.ipAddress} (${record.status})`).join('\n')
    : '- No IP records without a valid subnet.'
  return [
    subnets,
    '',
    '### VLAN/Subnet Gaps',
    duplicateVlans,
    vlansWithoutSubnet,
    '',
    '### IP Registry Gaps',
    orphaned,
  ].join('\n')
}
