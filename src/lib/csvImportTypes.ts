export type CsvImportType = 'sites' | 'locations' | 'assets' | 'users' | 'services' | 'vendors'
export type CsvImportProfile =
  | 'generic'
  | 'snipe_it_assets'
  | 'entra_users'
  | 'intune_devices'
  | 'netbox_sites'
  | 'netbox_devices'
  | 'unraid_containers'
  | 'portainer_containers'
  | 'nginx_proxy_hosts'
  | 'authentik_applications'
  | 'uptime_kuma_monitors'

export interface CsvImportPreviewRow {
  rowNumber: number
  label: string
  status: 'importable' | 'skipped' | 'error'
  errors: string[]
  warnings: string[]
}

export interface CsvImportPreview {
  importType: CsvImportType
  profile: CsvImportProfile
  workspaceId: string
  totalRows: number
  importableRows: number
  skippedRows: number
  errorRows: number
  warningRows: number
  rows: CsvImportPreviewRow[]
  warnings: string[]
}

export interface CsvImportReport {
  importType: CsvImportType
  profile: CsvImportProfile
  importedCount: number
  skippedCount: number
  errorCount: number
  warningCount: number
}

export type CsvFieldMapping = Record<string, string>

export interface CsvImportOptions {
  mapping?: CsvFieldMapping
}

export interface CsvImportFieldDefinition {
  key: string
  label: string
  required?: boolean
}
