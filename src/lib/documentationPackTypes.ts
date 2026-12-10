import type { Workspace } from '../types'

export type DocumentationPackType = 'full-workspace' | 'site-handover' | 'service-runbook' | 'missing-information'

export interface DocumentationPackOptions {
  workspaceId: string
  packType: DocumentationPackType
  siteId?: string
  serviceId?: string
  templateId?: string
  includeSettings?: DocumentationPackIncludeSettings
}

export interface DocumentationPackIncludeSettings {
  includeAssets: boolean
  includeServices: boolean
  includeKnownIssues: boolean
  includeAttachmentsMetadata: boolean
  includeNetwork: boolean
  includeVendorsLicensesContracts: boolean
  includeMissingInfo: boolean
  includeReviewLifecycle: boolean
}

export interface DocumentationPackFile {
  name: string
  content: string
  type: 'markdown' | 'json'
}

export interface DocumentationPackBinaryFile {
  name: string
  bytes: Uint8Array
}

export interface DocumentationPack {
  packType: DocumentationPackType
  workspace: Workspace
  scopeLabel: string
  folderName: string
  generatedAt: string
  files: DocumentationPackFile[]
  binaryFiles: DocumentationPackBinaryFile[]
  includedCount: number
  excludedCount: number
}
