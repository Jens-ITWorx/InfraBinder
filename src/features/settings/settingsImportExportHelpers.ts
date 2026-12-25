import { strToU8, zipSync } from 'fflate'
import type { CsvPack } from '../../lib/csvIntegrationPacks'
import type { CsvImportProfile, CsvImportType } from '../../lib/csvImport'
import { downloadBlobFile } from '../../lib/browserFiles'

export function downloadCsvPack(filename: string, pack: CsvPack) {
  const files = Object.fromEntries(pack.files.map((file) => [file.name, strToU8(file.content)]))
  const zip = zipSync(files, { level: 6 })
  downloadBlobFile(filename, new Blob([zip], { type: 'application/zip' }))
}

export function csvImportPlaceholder(profile: CsvImportProfile, importType: CsvImportType) {
  if (profile === 'snipe_it_assets') return 'Asset Name,Asset Tag,Serial,Manufacturer,Model,Status,Location,Notes'
  if (profile === 'entra_users') return 'Display Name,User Principal Name,Mail,Department,Job Title,Office Location'
  if (profile === 'intune_devices') return 'Device Name,Serial Number,Manufacturer,Model,Primary User UPN,Compliance State,OS Version'
  if (profile === 'netbox_sites') return 'Name,Slug,Status,Region,Tenant,Physical Address,Description'
  if (profile === 'netbox_devices') return 'Name,Device Type,Role,Manufacturer,Serial,Site,Status,Primary IP4'
  if (profile === 'unraid_containers') return 'Name,Image,Status,Ports,Stack,Description'
  if (profile === 'portainer_containers') return 'Name,Image,State,Published Ports,Stack,Environment'
  if (profile === 'nginx_proxy_hosts') return 'Domain Names,Forward Host,Certificate,Access List,Enabled,Description'
  if (profile === 'authentik_applications') return 'Name,Slug,Provider,Groups,Policies,Launch URL'
  if (profile === 'uptime_kuma_monitors') return 'Name,Type,URL,Status,Interval,Description'
  if (importType === 'users') return 'displayName,username,department,role,email,site,location,supportNotes'
  if (importType === 'sites') return 'name,type,address,primaryContact,notes'
  if (importType === 'locations') return 'name,site,type,floor,room,notes'
  if (importType === 'services') return 'name,purpose,criticality,owner,dependencies,escalation,notes'
  if (importType === 'vendors') return 'name,vendorType,website,supportUrl,supportEmail,supportPhone,accountReference,notes'
  return 'name,assetType,assetTag,serialNumber,ipAddress,notes'
}
