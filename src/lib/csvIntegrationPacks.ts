import type { LocalFirstData } from '../types/dataContracts'
import { byWorkspace } from './workspaceSelectors'
import { escapeCsvCell } from './csv'

export type CsvPackFile = {
  name: string
  content: string
}

export type CsvPack = {
  title: string
  workspaceId?: string
  workspaceName?: string
  files: CsvPackFile[]
}

const templateFiles: CsvPackFile[] = [
  {
    name: 'assets_template.csv',
    content: rows([
      ['name', 'assetType', 'brand', 'model', 'serialNumber', 'assetTag', 'status', 'site', 'location', 'ipAddress', 'macAddress', 'notes'],
      ['Example laptop', 'laptop', 'Example brand', 'Example model', 'SERIAL-123', 'ASSET-123', 'active', 'Main site', 'Office 1', '192.0.2.10', '00:00:5E:00:53:AF', 'Non-secret support notes only'],
    ]),
  },
  {
    name: 'users_template.csv',
    content: rows([
      ['displayName', 'username', 'department', 'role', 'email', 'site', 'location', 'accessNotes', 'supportNotes'],
      ['Example User', 'example.user', 'Operations', 'User', 'example.user@example.invalid', 'Main site', 'Office 1', 'Document where access is managed, not credentials', 'Non-secret support notes only'],
    ]),
  },
  {
    name: 'sites_template.csv',
    content: rows([
      ['name', 'type', 'address', 'primaryContact', 'notes'],
      ['Main site', 'office', 'Example street 1', 'Service desk', 'Non-secret site notes'],
    ]),
  },
  {
    name: 'services_template.csv',
    content: rows([
      ['name', 'purpose', 'criticality', 'owner', 'dependencies', 'escalation', 'notes'],
      ['Example service', 'Describe business purpose', 'standard', 'Service owner', 'Dependency names', 'Escalation path', 'Non-secret service notes'],
    ]),
  },
  {
    name: 'vendors_template.csv',
    content: rows([
      ['name', 'vendorType', 'website', 'supportUrl', 'supportEmail', 'supportPhone', 'accountReference', 'notes'],
      ['Example vendor', 'hardware', 'https://vendor.example.invalid', 'https://vendor.example.invalid/support', 'support@example.invalid', '+32 000 00 00 00', 'Reference only', 'Do not store license keys or passwords'],
    ]),
  },
  {
    name: 'network_objects_template.csv',
    content: rows([
      ['name', 'networkType', 'status', 'vlanId', 'cidr', 'site', 'location', 'notes'],
      ['Example VLAN', 'vlan', 'active', '10', '192.0.2.0/24', 'Main site', 'MDF', 'Non-secret network notes'],
    ]),
  },
]

export function buildCsvTemplatePack(): CsvPack {
  return {
    title: 'InfraBinder CSV integration templates',
    files: [
      ...templateFiles,
      {
        name: 'README.md',
        content: [
          '# InfraBinder CSV Integration Templates',
          '',
          'These templates contain no customer data.',
          'Use them for file-based, read-only/import-first integration preparation.',
          '',
          'Rules:',
          '',
          '- Do not store passwords, tokens, API keys, private keys or license keys.',
          '- Preview and validate imported data before applying it.',
          '- Map imported rows into one active workspace.',
          '- Keep destructive external changes out of InfraBinder.',
        ].join('\n'),
      },
    ],
  }
}

export function buildWorkspaceCsvExportPack(data: LocalFirstData, workspaceId: string): CsvPack {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  if (!workspace) throw new Error('Workspace not found')

  return {
    title: `${workspace.name} CSV integration export`,
    workspaceId,
    workspaceName: workspace.name,
    files: [
      {
        name: 'assets.csv',
        content: rows([
          ['id', 'name', 'assetType', 'brand', 'model', 'serialNumber', 'assetTag', 'status', 'siteId', 'locationId', 'ipAddress', 'macAddress', 'notes'],
          ...byWorkspace(data.assets, workspaceId).map((asset) => [
            asset.id,
            asset.name,
            asset.assetType,
            asset.brand,
            asset.model,
            asset.serialNumber,
            asset.assetTag,
            asset.status,
            asset.siteId,
            asset.locationId,
            asset.ipAddress,
            asset.macAddress,
            asset.notes,
          ]),
        ]),
      },
      {
        name: 'users.csv',
        content: rows([
          ['id', 'displayName', 'username', 'department', 'role', 'email', 'siteId', 'locationId', 'accessNotes', 'supportNotes'],
          ...byWorkspace(data.users, workspaceId).map((user) => [
            user.id,
            user.displayName,
            user.username,
            user.department,
            user.role,
            user.email,
            user.siteId,
            user.locationId,
            user.accessNotes,
            user.supportNotes,
          ]),
        ]),
      },
      {
        name: 'sites.csv',
        content: rows([
          ['id', 'name', 'type', 'address', 'primaryContact', 'notes'],
          ...byWorkspace(data.sites, workspaceId).map((site) => [site.id, site.name, site.type, site.address, site.primaryContact, site.notes]),
        ]),
      },
      {
        name: 'services.csv',
        content: rows([
          ['id', 'name', 'purpose', 'criticality', 'owner', 'dependencies', 'escalation', 'notes'],
          ...byWorkspace(data.services, workspaceId).map((service) => [
            service.id,
            service.name,
            service.purpose,
            service.criticality,
            service.owner,
            service.dependencies.join('; '),
            service.escalation,
            service.notes,
          ]),
        ]),
      },
      {
        name: 'vendors.csv',
        content: rows([
          ['id', 'name', 'vendorType', 'website', 'supportUrl', 'supportEmail', 'supportPhone', 'accountReference', 'notes'],
          ...byWorkspace(data.vendors, workspaceId).map((vendor) => [
            vendor.id,
            vendor.name,
            vendor.vendorType,
            vendor.website,
            vendor.supportUrl,
            vendor.supportEmail,
            vendor.supportPhone,
            vendor.accountReference,
            vendor.notes,
          ]),
        ]),
      },
      {
        name: 'network_objects.csv',
        content: rows([
          ['id', 'name', 'networkType', 'status', 'vlanId', 'cidr', 'siteId', 'locationId', 'notes'],
          ...byWorkspace(data.networkObjects, workspaceId).map((item) => [
            item.id,
            item.name,
            item.networkType,
            item.status,
            item.vlanId,
            item.cidr,
            item.siteId,
            item.locationId,
            item.notes,
          ]),
        ]),
      },
      {
        name: 'README.md',
        content: [
          `# ${workspace.name} CSV Integration Export`,
          '',
          `Workspace: ${workspace.name}`,
          `Scope: ${workspace.name} only`,
          'Included: current workspace data only',
          'Excluded: all other workspaces',
          '',
          'This export is intended for read-only/import-first integration preparation.',
          'It is not a backup replacement; use JSON export for restore workflows.',
          'Do not add passwords, tokens, API keys, private keys or license keys to CSV files.',
        ].join('\n'),
      },
    ],
  }
}

function rows(values: unknown[][]) {
  return values.map((row) => row.map(csvEscape).join(',')).join('\n')
}

export function csvEscape(value: unknown) {
  return escapeCsvCell(value, true)
}
