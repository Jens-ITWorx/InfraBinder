import type { InfraData } from '../types/dataContracts'

export type { InfraData } from '../types/dataContracts'

export interface SearchResult {
  id: string
  type: 'Asset' | 'User' | 'Service' | 'Procedure' | 'Command Snippet' | 'Known Issue' | 'Site' | 'Location' | 'Vendor' | 'License' | 'Contract' | 'Network' | 'Rack' | 'Capture Note' | 'Attachment' | 'Document'
  title: string
  context: string
  relations: string[]
  qualityScore?: number
}

export interface MissingInformationItem {
  id: string
  workspaceId: string
  severity: 'critical' | 'important' | 'low'
  objectId: string
  objectName: string
  objectType: 'Asset' | 'Service' | 'Procedure' | 'Site' | 'Location' | 'Vendor' | 'License' | 'Contract' | 'Network' | 'Rack'
  field: string
  impact: string
  suggestedAction: string
}

export interface DocumentOptions {
  workspaceId: string
  scope: 'full workspace' | 'site' | 'location' | 'user' | 'asset' | 'service' | 'procedure' | 'known issue' | 'vendor' | 'license' | 'contract' | 'network'
  scopeId?: string
  documentType:
    | 'user fiche'
    | 'asset fiche'
    | 'service description'
    | 'procedure document'
    | 'known issues report'
    | 'missing information report'
    | 'site handover'
    | 'location overview'
    | 'vendor summary'
    | 'license summary'
    | 'contract summary'
    | 'renewal report'
    | 'support contact report'
    | 'workspace vendor/license overview'
    | 'network overview'
    | 'vlan/subnet overview'
    | 'switch port summary'
    | 'wifi/ap overview'
    | 'firewall/internet summary'
    | 'network missing information report'
    | 'workspace handover'
  detailLevel: 'compact' | 'standard' | 'extended'
  includeRelations: boolean
  includeKnownIssues: boolean
  includeProcedures: boolean
  includeMissingInfo: boolean
  includeSupportNotes: boolean
  includeNetworkSummary: boolean
}

export type WorkspaceDataReader = InfraData
