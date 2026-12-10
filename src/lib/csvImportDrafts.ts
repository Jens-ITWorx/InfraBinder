import type { Asset, Service, Site, User, Vendor } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { validateAssetDraft, validateServiceDraft, validateSiteDraft, validateUserDraft, validateVendorDraft } from './forms'
import type { CsvImportProfile, CsvImportType } from './csvImportTypes'
import { normalizeHeader } from './csvImportParsing'

export function rowToDraft(data: LocalFirstData, workspaceId: string, importType: CsvImportType, row: Record<string, string>, index: number, profile: CsvImportProfile) {
  if (importType === 'sites') {
    return {
      id: importId(importType, workspaceId, row.name || `site-${index + 1}`),
      workspaceId,
      name: value(row, ['name', 'site', 'site_name', 'display', 'slug']),
      type: value(row, ['type', 'site_type', 'status', 'region']) || (profile === 'netbox_sites' ? 'netbox site' : 'site'),
      address: value(row, ['address', 'physical_address', 'shipping_address', 'facility']),
      primaryContact: value(row, ['primary_contact', 'primarycontact', 'contact', 'tenant', 'group']),
      notes: siteNotesForProfile(profile, row),
      assetIds: [],
      serviceIds: [],
    } satisfies Partial<Site>
  }
  if (importType === 'assets') {
    const assignedUser = findUserIdentity(data, workspaceId, value(row, ['assigned_user', 'assigned_to', 'primary_user', 'primary_user_upn', 'primaryuser', 'user_principal_name', 'userprincipalname']))
    return {
      id: importId(importType, workspaceId, value(row, ['asset_tag', 'assettag', 'name', 'asset_name', 'device_name', 'devicename']) || `asset-${index + 1}`),
      workspaceId,
      name: value(row, ['name', 'asset', 'device', 'asset_name', 'device_name', 'devicename', 'display']),
      assetType: assetTypeForProfile(profile, row),
      brand: value(row, ['brand', 'manufacturer', 'company', 'vendor']),
      model: value(row, ['model', 'model_name', 'modelname', 'device_type', 'devicetype', 'type']),
      serialNumber: value(row, ['serial_number', 'serialnumber', 'serial', 'serial_no', 'serialno']),
      assetTag: value(row, ['asset_tag', 'assettag', 'tag']),
      status: assetStatus(value(row, ['status', 'device_state', 'devicestate', 'compliance_state', 'compliancestate'])),
      assignedUserId: assignedUser,
      siteId: findByName(data.sites, workspaceId, value(row, ['site', 'site_name', 'site_name_full', 'site_display'])),
      locationId: findByName(data.locations, workspaceId, value(row, ['location', 'location_name', 'room', 'office_location', 'officelocation'])),
      ipAddress: value(row, ['ip_address', 'ipaddress', 'ip']),
      macAddress: value(row, ['mac_address', 'macaddress', 'mac']),
      serviceIds: idsForNames(data.services, workspaceId, value(row, ['service', 'services'])),
      procedureIds: idsForNames(data.procedures, workspaceId, value(row, ['procedure', 'procedures'])),
      knownIssueIds: [],
      notes: assetNotesForProfile(profile, row),
      qualityScore: 0,
      missingFields: [],
    } satisfies Partial<Asset>
  }
  if (importType === 'users') {
    return {
      id: importId(importType, workspaceId, value(row, ['username', 'email', 'display_name', 'displayname']) || `user-${index + 1}`),
      workspaceId,
      displayName: value(row, ['display_name', 'displayname', 'name']),
      username: value(row, ['username', 'user', 'user_principal_name', 'userprincipalname', 'upn']),
      department: value(row, ['department']),
      role: value(row, ['role', 'job_title', 'jobtitle', 'title']),
      email: value(row, ['email', 'mail', 'user_principal_name', 'userprincipalname']),
      siteId: findByName(data.sites, workspaceId, value(row, ['site', 'site_name']),
      ),
      locationId: findByName(data.locations, workspaceId, value(row, ['location', 'location_name', 'room', 'office_location', 'officelocation'])),
      assetIds: idsForNames(data.assets, workspaceId, value(row, ['asset', 'assets'])),
      serviceIds: idsForNames(data.services, workspaceId, value(row, ['service', 'services'])),
      accessNotes: value(row, ['access_notes', 'accessnotes']),
      supportNotes: userNotesForProfile(profile, row),
      qualityScore: 0,
    } satisfies Partial<User>
  }
  if (importType === 'services') {
    return {
      id: importId(importType, workspaceId, value(row, ['name', 'service', 'container', 'container_name', 'application', 'monitor', 'host', 'domain_names', 'domain']) || `service-${index + 1}`),
      workspaceId,
      name: serviceNameForProfile(profile, row),
      purpose: servicePurposeForProfile(profile, row),
      criticality: criticality(value(row, ['criticality', 'priority', 'status'])),
      owner: value(row, ['owner', 'team', 'group', 'stack', 'environment']),
      dependencies: serviceDependenciesForProfile(profile, row),
      assetIds: idsForNames(data.assets, workspaceId, value(row, ['asset', 'assets'])),
      procedureIds: idsForNames(data.procedures, workspaceId, value(row, ['procedure', 'procedures'])),
      knownIssueIds: [],
      escalation: value(row, ['escalation']),
      notes: serviceNotesForProfile(profile, row),
      qualityScore: 0,
      missingFields: [],
    } satisfies Partial<Service>
  }
  return {
    id: importId(importType, workspaceId, value(row, ['name', 'vendor']) || `vendor-${index + 1}`),
    workspaceId,
    name: value(row, ['name', 'vendor']),
    vendorType: vendorType(value(row, ['vendor_type', 'vendortype', 'type'])),
    website: value(row, ['website', 'url']),
    supportUrl: value(row, ['support_url', 'supporturl']),
    supportEmail: value(row, ['support_email', 'supportemail', 'email']),
    supportPhone: value(row, ['support_phone', 'supportphone', 'phone']),
    accountReference: value(row, ['account_reference', 'accountreference', 'reference']),
    credentialLocation: '',
    notes: value(row, ['notes', 'note']),
    linkedAssetIds: idsForNames(data.assets, workspaceId, value(row, ['asset', 'assets'])),
    linkedServiceIds: idsForNames(data.services, workspaceId, value(row, ['service', 'services'])),
    linkedContractIds: [],
  } satisfies Partial<Vendor>
}

export function validateDraft(data: LocalFirstData, workspaceId: string, importType: CsvImportType, draft: ReturnType<typeof rowToDraft>) {
  if (importType === 'sites') return validateSiteDraft(draft as Partial<Site>, data, workspaceId)
  if (importType === 'assets') return validateAssetDraft(draft as Partial<Asset>, data, workspaceId)
  if (importType === 'users') return validateUserDraft(draft as Partial<User>, data, workspaceId)
  if (importType === 'services') return validateServiceDraft(draft as Partial<Service>, data, workspaceId)
  return validateVendorDraft(draft as Partial<Vendor>, data, workspaceId)
}

export function addImportedEntity(data: LocalFirstData, workspaceId: string, importType: CsvImportType, draft: unknown, now: string): LocalFirstData {
  if (importType === 'sites') return { ...data, sites: [{ ...(draft as Site), createdAt: now, updatedAt: now }, ...data.sites] }
  if (importType === 'assets') return { ...data, assets: [{ ...(draft as Asset), createdAt: now, updatedAt: now }, ...data.assets] }
  if (importType === 'users') return { ...data, users: [{ ...(draft as User), createdAt: now, updatedAt: now }, ...data.users] }
  if (importType === 'services') return { ...data, services: [{ ...(draft as Service), createdAt: now, updatedAt: now }, ...data.services] }
  return { ...data, vendors: [{ ...(draft as Vendor), workspaceId, createdAt: now, updatedAt: now }, ...data.vendors] }
}

function value(row: Record<string, string>, keys: string[]) {
  return keys.map((key) => row[normalizeHeader(key)] ?? '').find((item) => item.trim())?.trim() ?? ''
}

export function previewLabel(importType: CsvImportType, draft: ReturnType<typeof rowToDraft>) {
  if (importType === 'users') return (draft as Partial<User>).displayName || (draft as Partial<User>).username || 'Unnamed user'
  if (importType === 'vendors') return (draft as Partial<Vendor>).name || 'Unnamed vendor'
  if (importType === 'services') return (draft as Partial<Service>).name || 'Unnamed service'
  if (importType === 'assets') return (draft as Partial<Asset>).name || (draft as Partial<Asset>).assetTag || 'Unnamed asset'
  return (draft as Partial<Site>).name || 'Unnamed site'
}

function findByName<T extends { id: string; workspaceId: string; name: string; archivedAt?: string }>(items: T[], workspaceId: string, name: string) {
  const normalized = normalizeCompare(name)
  if (!normalized) return ''
  return items.find((item) => item.workspaceId === workspaceId && !item.archivedAt && normalizeCompare(item.name) === normalized)?.id ?? ''
}

function findUserIdentity(data: LocalFirstData, workspaceId: string, identity: string) {
  const normalized = normalizeCompare(identity)
  if (!normalized) return ''
  return data.users.find((user) =>
    user.workspaceId === workspaceId
    && !user.archivedAt
    && [user.username, user.email, user.displayName].some((valueToCheck) => normalizeCompare(valueToCheck) === normalized),
  )?.id ?? ''
}

function idsForNames<T extends { id: string; workspaceId: string; name?: string; title?: string; displayName?: string; archivedAt?: string }>(items: T[], workspaceId: string, names: string) {
  const wanted = splitList(names).map(normalizeCompare)
  if (!wanted.length) return []
  return items
    .filter((item) => item.workspaceId === workspaceId && !item.archivedAt && wanted.includes(normalizeCompare(item.name ?? item.title ?? item.displayName ?? '')))
    .map((item) => item.id)
}

function splitList(valueToSplit: string) {
  return valueToSplit.split(/[;|]/).map((item) => item.trim()).filter(Boolean)
}

function importId(importType: CsvImportType, workspaceId: string, seed: string) {
  return `csv-${importType}-${workspaceId}-${slug(seed)}`
}

function slug(valueToSlug: string) {
  return valueToSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'row'
}

function normalizeCompare(input: string) {
  return input.trim().toLowerCase()
}

function assetStatus(input: string): Asset['status'] {
  const normalized = normalizeCompare(input).replace(/\s+/g, '_')
  if (['stock', 'maintenance', 'decommissioned'].includes(normalized)) return normalized as Asset['status']
  if (['retired', 'disposed', 'inactive'].includes(normalized)) return 'decommissioned'
  if (['noncompliant', 'not_compliant', 'unknown'].includes(normalized)) return 'maintenance'
  return 'in_use'
}

function criticality(input: string): Service['criticality'] {
  if (['low', 'medium', 'high', 'critical'].includes(input)) return input as Service['criticality']
  return 'medium'
}

function vendorType(input: string): Vendor['vendorType'] {
  if (['hardware', 'software', 'service_provider', 'internet_provider', 'support_partner', 'other'].includes(input)) return input as Vendor['vendorType']
  return 'other'
}

function assetTypeForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  if (profile === 'netbox_devices') return value(row, ['role', 'device_role', 'devicerole']) || 'network device'
  if (profile === 'intune_devices') return value(row, ['operating_system', 'operatingsystem', 'os']) || 'managed device'
  return value(row, ['asset_type', 'assettype', 'type', 'category']) || 'device'
}

function assetNotesForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  const base = value(row, ['notes', 'note'])
  if (profile === 'intune_devices') {
    return [
      base,
      value(row, ['compliance_state', 'compliancestate']) ? `Compliance: ${value(row, ['compliance_state', 'compliancestate'])}` : '',
      value(row, ['ownership']) ? `Ownership: ${value(row, ['ownership'])}` : '',
      value(row, ['os_version', 'osversion']) ? `OS version: ${value(row, ['os_version', 'osversion'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'snipe_it_assets') {
    return [
      base,
      value(row, ['checkout_to', 'checked_out_to', 'assigned_to']) ? `Assigned in Snipe-IT: ${value(row, ['checkout_to', 'checked_out_to', 'assigned_to'])}` : '',
      value(row, ['warranty_expires', 'warranty']) ? `Warranty: ${value(row, ['warranty_expires', 'warranty'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'netbox_devices') {
    return [
      base,
      value(row, ['role', 'device_role', 'devicerole']) ? `NetBox role: ${value(row, ['role', 'device_role', 'devicerole'])}` : '',
      value(row, ['status']) ? `NetBox status: ${value(row, ['status'])}` : '',
      value(row, ['primary_ip4', 'primary_ip', 'ip_address']) ? `Primary IP: ${value(row, ['primary_ip4', 'primary_ip', 'ip_address'])}` : '',
    ].filter(Boolean).join('\n')
  }
  return base
}

function siteNotesForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  const base = value(row, ['notes', 'note', 'description'])
  if (profile !== 'netbox_sites') return base
  return [
    base,
    value(row, ['slug']) ? `NetBox slug: ${value(row, ['slug'])}` : '',
    value(row, ['region']) ? `Region: ${value(row, ['region'])}` : '',
    value(row, ['tenant']) ? `Tenant: ${value(row, ['tenant'])}` : '',
  ].filter(Boolean).join('\n')
}

function serviceNameForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  if (profile === 'nginx_proxy_hosts') return value(row, ['domain_names', 'domain', 'host', 'name']) || 'Proxy host'
  if (profile === 'authentik_applications') return value(row, ['name', 'application', 'slug']) || 'Authentik application'
  if (profile === 'uptime_kuma_monitors') return value(row, ['name', 'monitor', 'friendly_name', 'friendlyname']) || 'Uptime Kuma monitor'
  return value(row, ['name', 'service', 'container', 'container_name', 'application', 'monitor'])
}

function servicePurposeForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  if (profile === 'unraid_containers' || profile === 'portainer_containers') return `Container reference: ${value(row, ['image', 'image_name', 'repository']) || 'image not documented'}`
  if (profile === 'nginx_proxy_hosts') return `Reverse proxy reference to ${value(row, ['forward_host', 'forward_hostname', 'target', 'url']) || 'target not documented'}`
  if (profile === 'authentik_applications') return `Identity/application reference: ${value(row, ['provider', 'launch_url', 'url']) || 'provider not documented'}`
  if (profile === 'uptime_kuma_monitors') return `Monitoring reference for ${value(row, ['url', 'target', 'hostname']) || 'target not documented'}`
  return value(row, ['purpose', 'description'])
}

function serviceDependenciesForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  const generic = splitList(value(row, ['dependencies', 'dependency']))
  if (generic.length) return generic
  if (profile === 'unraid_containers' || profile === 'portainer_containers') return splitList(value(row, ['image', 'image_name', 'repository']))
  if (profile === 'nginx_proxy_hosts') return splitList(value(row, ['forward_host', 'forward_hostname', 'target', 'url']))
  if (profile === 'authentik_applications') return splitList(value(row, ['provider', 'groups', 'policies']))
  if (profile === 'uptime_kuma_monitors') return splitList(value(row, ['url', 'target', 'hostname']))
  return []
}

function serviceNotesForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  const base = value(row, ['notes', 'note', 'description'])
  if (profile === 'unraid_containers' || profile === 'portainer_containers') {
    return [
      base,
      value(row, ['status', 'state']) ? `Container status: ${value(row, ['status', 'state'])}` : '',
      value(row, ['ports', 'published_ports']) ? `Ports: ${value(row, ['ports', 'published_ports'])}` : '',
      value(row, ['stack', 'compose_project']) ? `Stack/project: ${value(row, ['stack', 'compose_project'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'nginx_proxy_hosts') {
    return [
      base,
      value(row, ['ssl', 'certificate', 'certificate_name']) ? `Certificate: ${value(row, ['ssl', 'certificate', 'certificate_name'])}` : '',
      value(row, ['access_list', 'accesslist']) ? `Access list: ${value(row, ['access_list', 'accesslist'])}` : '',
      value(row, ['enabled']) ? `Enabled: ${value(row, ['enabled'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'authentik_applications') {
    return [
      base,
      value(row, ['slug']) ? `Slug: ${value(row, ['slug'])}` : '',
      value(row, ['provider']) ? `Provider: ${value(row, ['provider'])}` : '',
      value(row, ['groups', 'policies']) ? `Access: ${value(row, ['groups', 'policies'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'uptime_kuma_monitors') {
    return [
      base,
      value(row, ['type']) ? `Monitor type: ${value(row, ['type'])}` : '',
      value(row, ['status']) ? `Last exported status: ${value(row, ['status'])}` : '',
      value(row, ['interval']) ? `Interval: ${value(row, ['interval'])}` : '',
    ].filter(Boolean).join('\n')
  }
  return base
}

function userNotesForProfile(profile: CsvImportProfile, row: Record<string, string>) {
  if (profile !== 'entra_users') return value(row, ['support_notes', 'supportnotes', 'notes'])
  return [
    value(row, ['support_notes', 'supportnotes', 'notes']),
    value(row, ['account_enabled', 'accountenabled']) ? `Account enabled: ${value(row, ['account_enabled', 'accountenabled'])}` : '',
    value(row, ['usage_location', 'usagelocation']) ? `Usage location: ${value(row, ['usage_location', 'usagelocation'])}` : '',
  ].filter(Boolean).join('\n')
}
