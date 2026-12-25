import type { CsvFieldMapping, CsvImportFieldDefinition, CsvImportProfile, CsvImportType } from './csvImportTypes'
import { normalizeHeader } from './csvImportParsing'

export function getCsvImportFieldDefinitions(importType: CsvImportType): CsvImportFieldDefinition[] {
  const fields: Record<CsvImportType, CsvImportFieldDefinition[]> = {
    sites: [
      { key: 'name', label: 'Name', required: true },
      { key: 'type', label: 'Type' },
      { key: 'address', label: 'Address' },
      { key: 'primaryContact', label: 'Primary contact' },
      { key: 'notes', label: 'Notes' },
    ],
    locations: [
      { key: 'name', label: 'Name', required: true },
      { key: 'site', label: 'Site', required: true },
      { key: 'type', label: 'Type' },
      { key: 'floor', label: 'Floor' },
      { key: 'room', label: 'Room' },
      { key: 'notes', label: 'Notes' },
    ],
    assets: [
      { key: 'name', label: 'Name', required: true },
      { key: 'assetType', label: 'Asset type' },
      { key: 'brand', label: 'Brand' },
      { key: 'model', label: 'Model' },
      { key: 'serialNumber', label: 'Serial number' },
      { key: 'assetTag', label: 'Asset tag' },
      { key: 'status', label: 'Status' },
      { key: 'site', label: 'Site' },
      { key: 'location', label: 'Location' },
      { key: 'assignedUser', label: 'Assigned user' },
      { key: 'ipAddress', label: 'IP address' },
      { key: 'macAddress', label: 'MAC address' },
      { key: 'notes', label: 'Notes' },
    ],
    users: [
      { key: 'displayName', label: 'Display name', required: true },
      { key: 'username', label: 'Username' },
      { key: 'department', label: 'Department' },
      { key: 'role', label: 'Role' },
      { key: 'email', label: 'Email' },
      { key: 'site', label: 'Site' },
      { key: 'location', label: 'Location' },
      { key: 'accessNotes', label: 'Access notes' },
      { key: 'supportNotes', label: 'Support notes' },
    ],
    services: [
      { key: 'name', label: 'Name', required: true },
      { key: 'purpose', label: 'Purpose' },
      { key: 'criticality', label: 'Criticality' },
      { key: 'owner', label: 'Owner' },
      { key: 'dependencies', label: 'Dependencies' },
      { key: 'escalation', label: 'Escalation' },
      { key: 'notes', label: 'Notes' },
    ],
    vendors: [
      { key: 'name', label: 'Name', required: true },
      { key: 'vendorType', label: 'Vendor type' },
      { key: 'website', label: 'Website' },
      { key: 'supportUrl', label: 'Support URL' },
      { key: 'supportEmail', label: 'Support email' },
      { key: 'supportPhone', label: 'Support phone' },
      { key: 'accountReference', label: 'Account reference' },
      { key: 'notes', label: 'Notes' },
    ],
  }
  return fields[importType]
}

export function buildCsvMappingSuggestions(sourceHeaders: string[], importType: CsvImportType): CsvFieldMapping {
  const normalizedHeaders = sourceHeaders.map((header) => normalizeHeader(header))
  const suggestions: CsvFieldMapping = {}
  getCsvImportFieldDefinitions(importType).forEach((field) => {
    const match = normalizedHeaders.find((header) => fieldAliases(field.key).includes(header))
    if (match) suggestions[field.key] = match
  })
  return suggestions
}

export function csvImportTypeLabel(importType: CsvImportType) {
  const labels: Record<CsvImportType, string> = {
    sites: 'Sites',
    locations: 'Locations',
    assets: 'Assets',
    users: 'Users',
    services: 'Services',
    vendors: 'Vendors',
  }
  return labels[importType]
}

export function csvImportProfileLabel(profile: CsvImportProfile) {
  const labels: Record<CsvImportProfile, string> = {
    generic: 'Generic CSV',
    snipe_it_assets: 'Snipe-IT assets CSV',
    entra_users: 'Microsoft Entra users CSV',
    intune_devices: 'Microsoft Intune devices CSV',
    netbox_sites: 'NetBox sites CSV',
    netbox_devices: 'NetBox devices CSV',
    unraid_containers: 'Unraid containers CSV',
    portainer_containers: 'Portainer containers CSV',
    nginx_proxy_hosts: 'Nginx Proxy Manager hosts CSV',
    authentik_applications: 'Authentik applications CSV',
    uptime_kuma_monitors: 'Uptime Kuma monitors CSV',
  }
  return labels[profile]
}

export function csvImportTypeForProfile(profile: CsvImportProfile, fallback: CsvImportType): CsvImportType {
  if (profile === 'netbox_sites') return 'sites'
  if (profile === 'snipe_it_assets' || profile === 'intune_devices' || profile === 'netbox_devices') return 'assets'
  if (profile === 'entra_users') return 'users'
  if (['unraid_containers', 'portainer_containers', 'nginx_proxy_hosts', 'authentik_applications', 'uptime_kuma_monitors'].includes(profile)) return 'services'
  return fallback
}

export function fieldAliases(fieldKey: string) {
  const aliases: Record<string, string[]> = {
    name: ['name', 'display_name', 'displayname', 'device_label', 'device_name', 'asset_name', 'service_name', 'vendor_name', 'label', 'title'],
    type: ['type', 'kind', 'category', 'status'],
    assetType: ['asset_type', 'assettype', 'type', 'kind', 'category', 'device_type'],
    brand: ['brand', 'manufacturer', 'vendor'],
    model: ['model', 'model_name', 'device_type'],
    serialNumber: ['serial_number', 'serialnumber', 'serial', 'serial_id', 'serial_no'],
    assetTag: ['asset_tag', 'assettag', 'tag', 'inventory_code', 'inventory_id'],
    status: ['status', 'state', 'device_state', 'compliance_state'],
    site: ['site', 'site_name', 'location_site'],
    location: ['location', 'location_name', 'room', 'office_location'],
    floor: ['floor', 'level', 'storey'],
    room: ['room', 'room_number', 'room_name'],
    assignedUser: ['assigned_user', 'assigned_to', 'primary_user', 'primary_user_upn', 'user_principal_name'],
    ipAddress: ['ip_address', 'ipaddress', 'ip', 'ipv4', 'primary_ip4'],
    macAddress: ['mac_address', 'macaddress', 'mac'],
    notes: ['notes', 'note', 'description', 'support_memo', 'memo', 'comments'],
    displayName: ['display_name', 'displayname', 'name', 'full_name'],
    username: ['username', 'user', 'user_principal_name', 'upn', 'login'],
    department: ['department', 'dept'],
    role: ['role', 'job_title', 'title'],
    email: ['email', 'mail', 'user_principal_name', 'upn'],
    accessNotes: ['access_notes', 'accessnotes', 'access'],
    supportNotes: ['support_notes', 'supportnotes', 'notes', 'support_memo'],
    purpose: ['purpose', 'description', 'service_description'],
    criticality: ['criticality', 'priority'],
    owner: ['owner', 'team', 'group'],
    dependencies: ['dependencies', 'dependency', 'depends_on', 'target', 'url'],
    escalation: ['escalation', 'escalation_path'],
    vendorType: ['vendor_type', 'vendortype', 'type', 'category'],
    website: ['website', 'url', 'homepage'],
    supportUrl: ['support_url', 'supporturl', 'support_link'],
    supportEmail: ['support_email', 'supportemail', 'email'],
    supportPhone: ['support_phone', 'supportphone', 'phone'],
    accountReference: ['account_reference', 'accountreference', 'reference', 'customer_id'],
    address: ['address', 'physical_address', 'shipping_address'],
    primaryContact: ['primary_contact', 'primarycontact', 'contact'],
  }
  return aliases[fieldKey] ?? [normalizeHeader(fieldKey)]
}
