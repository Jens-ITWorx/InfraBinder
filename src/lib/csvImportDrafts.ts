import type { Asset, Location, Service, Site, User, Vendor } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { validateAssetDraft, validateLocationDraft, validateServiceDraft, validateSiteDraft, validateUserDraft, validateVendorDraft } from './forms'
import type { CsvImportProfile, CsvImportType } from './csvImportTypes'
import type { FieldReader } from './csvImportParsing'
import { importPlace, importReference, importReferences, importRequiredSite, splitImportList } from './csvImportReferences'

export function rowToDraft(data: LocalFirstData, workspaceId: string, importType: CsvImportType, cells: FieldReader, index: number, profile: CsvImportProfile, warnings: string[] = [], errors: Record<string, string> = {}) {
  const { find, read } = cells
  // Values a profile puts together stay out when their field is not imported, and give way to a column the user picked.
  const notes = (field: string, build: typeof assetNotesForProfile) => cells.isSkipped(field) ? '' : build(profile, cells)
  const chosen = (field: string, build: typeof assetNotesForProfile) => cells.isMapped(field) ? read(field, []) : build(profile, cells)
  if (importType === 'sites') {
    const name = read('name', ['name', 'site', 'site_name', 'display', 'slug'])
    return {
      id: importId(importType, workspaceId, name || `site-${index + 1}`),
      workspaceId,
      name,
      type: read('type', ['type', 'site_type', 'status', 'region']) || (profile === 'netbox_sites' ? 'netbox site' : 'site'),
      address: read('address', ['address', 'physical_address', 'shipping_address', 'facility']),
      primaryContact: read('primaryContact', ['primary_contact', 'primarycontact', 'contact', 'tenant', 'group']),
      notes: notes('notes', siteNotesForProfile),
      assetIds: [],
      serviceIds: [],
    } satisfies Partial<Site>
  }
  if (importType === 'locations') {
    const name = read('name', ['name', 'location', 'location_name', 'display'])
    return {
      id: importId(importType, workspaceId, name || `location-${index + 1}`),
      workspaceId,
      siteId: importRequiredSite(data.sites, workspaceId, rowSite(cells), errors),
      name,
      type: read('type', ['type', 'location_type', 'kind', 'category']) || 'location',
      floor: read('floor', ['floor', 'level', 'storey']),
      room: read('room', ['room', 'room_number', 'room_name']),
      notes: read('notes', ['notes', 'note', 'description']),
    } satisfies Partial<Location>
  }
  if (importType === 'assets') {
    const assignedUser = read('assignedUser', ['assigned_user', 'assigneduser', 'assigned_to', 'primary_user', 'primary_user_upn', 'primaryuser', 'user_principal_name', 'userprincipalname'])
    const name = read('name', ['name', 'asset', 'device', 'asset_name', 'device_name', 'devicename', 'display'])
    const assetTag = read('assetTag', ['asset_tag', 'assettag', 'tag'])
    return {
      id: importId(importType, workspaceId, assetTag || name || `asset-${index + 1}`),
      workspaceId,
      name,
      assetType: chosen('assetType', assetTypeForProfile) || 'device',
      brand: read('brand', ['brand', 'manufacturer', 'company', 'vendor']),
      model: read('model', ['model', 'model_name', 'modelname', 'device_type', 'devicetype', 'type']),
      serialNumber: read('serialNumber', ['serial_number', 'serialnumber', 'serial', 'serial_no', 'serialno']),
      assetTag,
      status: assetStatus(read('status', ['status', 'device_state', 'devicestate', 'compliance_state', 'compliancestate']), warnings),
      assignedUserId: importReference(data.users, workspaceId, 'User', assignedUser, warnings),
      ...rowPlace(data, workspaceId, cells, warnings),
      ipAddress: read('ipAddress', ['ip_address', 'ipaddress', 'ip']),
      macAddress: read('macAddress', ['mac_address', 'macaddress', 'mac']),
      serviceIds: importReferences(data.services, workspaceId, 'Service', find(['service', 'services']), warnings),
      procedureIds: importReferences(data.procedures, workspaceId, 'Procedure', find(['procedure', 'procedures']), warnings),
      knownIssueIds: [],
      notes: notes('notes', assetNotesForProfile),
      qualityScore: 0,
      missingFields: [],
    } satisfies Partial<Asset>
  }
  if (importType === 'users') {
    const displayName = read('displayName', ['display_name', 'displayname', 'name'])
    const username = read('username', ['username', 'user', 'user_principal_name', 'userprincipalname', 'upn'])
    return {
      id: importId(importType, workspaceId, username || displayName || `user-${index + 1}`),
      workspaceId,
      displayName,
      username,
      department: read('department', ['department']),
      role: read('role', ['role', 'job_title', 'jobtitle', 'title']),
      email: read('email', ['email', 'mail', 'user_principal_name', 'userprincipalname']),
      ...rowPlace(data, workspaceId, cells, warnings),
      assetIds: importReferences(data.assets, workspaceId, 'Asset', find(['asset', 'assets']), warnings),
      serviceIds: importReferences(data.services, workspaceId, 'Service', find(['service', 'services']), warnings),
      accessNotes: read('accessNotes', ['access_notes', 'accessnotes']),
      supportNotes: notes('supportNotes', userNotesForProfile),
      qualityScore: 0,
    } satisfies Partial<User>
  }
  if (importType === 'services') {
    const name = chosen('name', serviceNameForProfile)
    return {
      id: importId(importType, workspaceId, name || `service-${index + 1}`),
      workspaceId,
      name,
      purpose: chosen('purpose', servicePurposeForProfile),
      criticality: known<Service['criticality']>(read('criticality', ['criticality', 'priority']), ['low', 'medium', 'high', 'critical'], 'medium', 'Criticality', warnings),
      owner: read('owner', ['owner', 'team', 'group', 'stack', 'environment']),
      dependencies: splitImportList(chosen('dependencies', serviceDependenciesForProfile)),
      assetIds: importReferences(data.assets, workspaceId, 'Asset', find(['asset', 'assets']), warnings),
      procedureIds: importReferences(data.procedures, workspaceId, 'Procedure', find(['procedure', 'procedures']), warnings),
      knownIssueIds: [],
      escalation: read('escalation', ['escalation']),
      notes: notes('notes', serviceNotesForProfile),
      qualityScore: 0,
      missingFields: [],
    } satisfies Partial<Service>
  }
  const name = read('name', ['name', 'vendor'])
  return {
    id: importId(importType, workspaceId, name || `vendor-${index + 1}`),
    workspaceId,
    name,
    vendorType: known<Vendor['vendorType']>(read('vendorType', ['vendor_type', 'vendortype', 'type']), ['hardware', 'software', 'service_provider', 'internet_provider', 'support_partner', 'other'], 'other', 'Vendor type', warnings),
    website: read('website', ['website', 'url']),
    supportUrl: read('supportUrl', ['support_url', 'supporturl']),
    supportEmail: read('supportEmail', ['support_email', 'supportemail', 'email']),
    supportPhone: read('supportPhone', ['support_phone', 'supportphone', 'phone']),
    accountReference: read('accountReference', ['account_reference', 'accountreference', 'reference']),
    credentialLocation: '',
    notes: read('notes', ['notes', 'note']),
    linkedAssetIds: importReferences(data.assets, workspaceId, 'Asset', find(['asset', 'assets']), warnings),
    linkedServiceIds: importReferences(data.services, workspaceId, 'Service', find(['service', 'services']), warnings),
    linkedContractIds: [],
  } satisfies Partial<Vendor>
}

export function validateDraft(data: LocalFirstData, workspaceId: string, importType: CsvImportType, draft: ReturnType<typeof rowToDraft>) {
  if (importType === 'sites') return validateSiteDraft(draft as Partial<Site>, data, workspaceId)
  if (importType === 'locations') return validateLocationDraft(draft as Partial<Location>, data, workspaceId)
  if (importType === 'assets') return validateAssetDraft(draft as Partial<Asset>, data, workspaceId)
  if (importType === 'users') return validateUserDraft(draft as Partial<User>, data, workspaceId)
  if (importType === 'services') return validateServiceDraft(draft as Partial<Service>, data, workspaceId)
  return validateVendorDraft(draft as Partial<Vendor>, data, workspaceId)
}

export function addImportedEntity(data: LocalFirstData, workspaceId: string, importType: CsvImportType, draft: unknown, now: string): LocalFirstData {
  if (importType === 'sites') return { ...data, sites: [{ ...(draft as Site), createdAt: now, updatedAt: now }, ...data.sites] }
  if (importType === 'locations') return { ...data, locations: [{ ...(draft as Location), createdAt: now, updatedAt: now }, ...data.locations] }
  if (importType === 'assets') return { ...data, assets: [{ ...(draft as Asset), createdAt: now, updatedAt: now }, ...data.assets] }
  if (importType === 'users') return { ...data, users: [{ ...(draft as User), createdAt: now, updatedAt: now }, ...data.users] }
  if (importType === 'services') return { ...data, services: [{ ...(draft as Service), createdAt: now, updatedAt: now }, ...data.services] }
  return { ...data, vendors: [{ ...(draft as Vendor), workspaceId, createdAt: now, updatedAt: now }, ...data.vendors] }
}

export function previewLabel(importType: CsvImportType, draft: ReturnType<typeof rowToDraft>) {
  if (importType === 'users') return (draft as Partial<User>).displayName || (draft as Partial<User>).username || 'Unnamed user'
  if (importType === 'vendors') return (draft as Partial<Vendor>).name || 'Unnamed vendor'
  if (importType === 'services') return (draft as Partial<Service>).name || 'Unnamed service'
  if (importType === 'locations') return (draft as Partial<Location>).name || 'Unnamed location'
  if (importType === 'assets') return (draft as Partial<Asset>).name || (draft as Partial<Asset>).assetTag || 'Unnamed asset'
  return (draft as Partial<Site>).name || 'Unnamed site'
}

function rowSite({ find, read, isMapped }: FieldReader) {
  return {
    site: read('site', ['site', 'site_name', 'site_name_full', 'site_display']),
    siteId: isMapped('site') ? '' : find(['site_id', 'siteid']),
  }
}

function rowPlace(data: LocalFirstData, workspaceId: string, cells: FieldReader, warnings: string[]) {
  const { find, read, isMapped } = cells
  return importPlace(data, workspaceId, {
    ...rowSite(cells),
    location: read('location', ['location', 'location_name', 'room', 'office_location', 'officelocation']),
    locationId: isMapped('location') ? '' : find(['location_id', 'locationid']),
  }, warnings)
}

function importId(importType: CsvImportType, workspaceId: string, seed: string) {
  return `csv-${importType}-${workspaceId}-${slug(seed)}`
}

function slug(valueToSlug: string) {
  return valueToSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'row'
}

const assetStatuses: Record<Asset['status'], string[]> = {
  in_use: ['active', 'deployed', 'assigned', 'online', 'compliant', 'enabled'],
  stock: ['in_stock', 'spare', 'inventory'],
  maintenance: ['noncompliant', 'not_compliant', 'unknown', 'in_repair'],
  decommissioned: ['retired', 'disposed', 'inactive', 'archived'],
}

function assetStatus(input: string, warnings: string[]): Asset['status'] {
  const normalized = input.trim().toLowerCase().replace(/[\s-]+/g, '_')
  const synonym = (Object.keys(assetStatuses) as Asset['status'][]).find((status) => assetStatuses[status].includes(normalized))
  return synonym ?? known(input, Object.keys(assetStatuses) as Asset['status'][], 'in_use', 'Status', warnings)
}

function known<T extends string>(input: string, allowed: T[], fallback: T, label: string, warnings: string[]): T {
  const match = allowed.find((item) => item === input.trim().toLowerCase().replace(/[\s-]+/g, '_'))
  if (!match && input.trim()) warnings.push(`${label} "${input}" is not known; the row is imported as ${fallback.replaceAll('_', ' ')}.`)
  return match ?? fallback
}

function assetTypeForProfile(profile: CsvImportProfile, { find }: FieldReader) {
  if (profile === 'netbox_devices') return find(['role', 'device_role', 'devicerole']) || 'network device'
  if (profile === 'intune_devices') return find(['operating_system', 'operatingsystem', 'os']) || 'managed device'
  return find(['asset_type', 'assettype', 'type', 'category'])
}

function assetNotesForProfile(profile: CsvImportProfile, { find, read }: FieldReader) {
  const base = read('notes', ['notes', 'note'])
  if (profile === 'intune_devices') {
    return [
      base,
      find(['compliance_state', 'compliancestate']) ? `Compliance: ${find(['compliance_state', 'compliancestate'])}` : '',
      find(['ownership']) ? `Ownership: ${find(['ownership'])}` : '',
      find(['os_version', 'osversion']) ? `OS version: ${find(['os_version', 'osversion'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'snipe_it_assets') {
    return [
      base,
      find(['checkout_to', 'checked_out_to', 'assigned_to']) ? `Assigned in Snipe-IT: ${find(['checkout_to', 'checked_out_to', 'assigned_to'])}` : '',
      find(['warranty_expires', 'warranty']) ? `Warranty: ${find(['warranty_expires', 'warranty'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'netbox_devices') {
    return [
      base,
      find(['role', 'device_role', 'devicerole']) ? `NetBox role: ${find(['role', 'device_role', 'devicerole'])}` : '',
      find(['status']) ? `NetBox status: ${find(['status'])}` : '',
      find(['primary_ip4', 'primary_ip', 'ip_address']) ? `Primary IP: ${find(['primary_ip4', 'primary_ip', 'ip_address'])}` : '',
    ].filter(Boolean).join('\n')
  }
  return base
}

function siteNotesForProfile(profile: CsvImportProfile, { find, read }: FieldReader) {
  const base = read('notes', ['notes', 'note', 'description'])
  if (profile !== 'netbox_sites') return base
  return [
    base,
    find(['slug']) ? `NetBox slug: ${find(['slug'])}` : '',
    find(['region']) ? `Region: ${find(['region'])}` : '',
    find(['tenant']) ? `Tenant: ${find(['tenant'])}` : '',
  ].filter(Boolean).join('\n')
}

function serviceNameForProfile(profile: CsvImportProfile, { find }: FieldReader) {
  if (profile === 'nginx_proxy_hosts') return find(['domain_names', 'domain', 'host', 'name']) || 'Proxy host'
  if (profile === 'authentik_applications') return find(['name', 'application', 'slug']) || 'Authentik application'
  if (profile === 'uptime_kuma_monitors') return find(['name', 'monitor', 'friendly_name', 'friendlyname']) || 'Uptime Kuma monitor'
  return find(['name', 'service', 'container', 'container_name', 'application', 'monitor'])
}

function servicePurposeForProfile(profile: CsvImportProfile, { find }: FieldReader) {
  if (profile === 'unraid_containers' || profile === 'portainer_containers') return `Container reference: ${find(['image', 'image_name', 'repository']) || 'image not documented'}`
  if (profile === 'nginx_proxy_hosts') return `Reverse proxy reference to ${find(['forward_host', 'forward_hostname', 'target', 'url']) || 'target not documented'}`
  if (profile === 'authentik_applications') return `Identity/application reference: ${find(['provider', 'launch_url', 'url']) || 'provider not documented'}`
  if (profile === 'uptime_kuma_monitors') return `Monitoring reference for ${find(['url', 'target', 'hostname']) || 'target not documented'}`
  return find(['purpose', 'description'])
}

function serviceDependenciesForProfile(profile: CsvImportProfile, { find }: FieldReader) {
  const byProfile: Partial<Record<CsvImportProfile, string[]>> = {
    unraid_containers: ['image', 'image_name', 'repository'],
    portainer_containers: ['image', 'image_name', 'repository'],
    nginx_proxy_hosts: ['forward_host', 'forward_hostname', 'target', 'url'],
    authentik_applications: ['provider', 'groups', 'policies'],
    uptime_kuma_monitors: ['url', 'target', 'hostname'],
  }
  return find(['dependencies', 'dependency']) || find(byProfile[profile] ?? [])
}

function serviceNotesForProfile(profile: CsvImportProfile, { find, read }: FieldReader) {
  const base = read('notes', ['notes', 'note', 'description'])
  if (profile === 'unraid_containers' || profile === 'portainer_containers') {
    return [
      base,
      find(['status', 'state']) ? `Container status: ${find(['status', 'state'])}` : '',
      find(['ports', 'published_ports']) ? `Ports: ${find(['ports', 'published_ports'])}` : '',
      find(['stack', 'compose_project']) ? `Stack/project: ${find(['stack', 'compose_project'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'nginx_proxy_hosts') {
    return [
      base,
      find(['ssl', 'certificate', 'certificate_name']) ? `Certificate: ${find(['ssl', 'certificate', 'certificate_name'])}` : '',
      find(['access_list', 'accesslist']) ? `Access list: ${find(['access_list', 'accesslist'])}` : '',
      find(['enabled']) ? `Enabled: ${find(['enabled'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'authentik_applications') {
    return [
      base,
      find(['slug']) ? `Slug: ${find(['slug'])}` : '',
      find(['provider']) ? `Provider: ${find(['provider'])}` : '',
      find(['groups', 'policies']) ? `Access: ${find(['groups', 'policies'])}` : '',
    ].filter(Boolean).join('\n')
  }
  if (profile === 'uptime_kuma_monitors') {
    return [
      base,
      find(['type']) ? `Monitor type: ${find(['type'])}` : '',
      find(['status']) ? `Last exported status: ${find(['status'])}` : '',
      find(['interval']) ? `Interval: ${find(['interval'])}` : '',
    ].filter(Boolean).join('\n')
  }
  return base
}

function userNotesForProfile(profile: CsvImportProfile, { find, read }: FieldReader) {
  if (profile !== 'entra_users') return read('supportNotes', ['support_notes', 'supportnotes', 'notes'])
  return [
    read('supportNotes', ['support_notes', 'supportnotes', 'notes']),
    find(['account_enabled', 'accountenabled']) ? `Account enabled: ${find(['account_enabled', 'accountenabled'])}` : '',
    find(['usage_location', 'usagelocation']) ? `Usage location: ${find(['usage_location', 'usagelocation'])}` : '',
  ].filter(Boolean).join('\n')
}
