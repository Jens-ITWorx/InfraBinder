import type { LocalFirstData } from '../types/dataContracts'
import { recordName } from './markdownFormat'
import type { DocumentOptions } from './workspaceTypes'

export type DocumentType = DocumentOptions['documentType']
export type DocumentScope = DocumentOptions['scope']
export type DocumentSection = 'includeRelations' | 'includeKnownIssues' | 'includeProcedures' | 'includeMissingInfo' | 'includeSupportNotes' | 'includeNetworkSummary'
/** Where the document generator starts when it is opened from a record. */
export type DocumentTarget = Pick<DocumentOptions, 'documentType' | 'scope' | 'scopeId'> & { templateId?: string }

const recordSections: DocumentSection[] = ['includeRelations', 'includeKnownIssues', 'includeProcedures', 'includeMissingInfo', 'includeSupportNotes', 'includeNetworkSummary']
const supplierSections: DocumentSection[] = ['includeRelations', 'includeKnownIssues', 'includeMissingInfo', 'includeSupportNotes']
const networkRule = { scopes: ['full workspace', 'site'] as DocumentScope[], sections: [] as DocumentSection[] }

/** Which scopes a document type can describe, and which optional sections it really has. */
export const documentTypeRules: Record<DocumentType, { scopes: DocumentScope[]; sections: DocumentSection[] }> = {
  'user fiche': { scopes: ['user'], sections: recordSections.slice(0, 5) },
  'asset fiche': { scopes: ['asset'], sections: recordSections },
  'service description': { scopes: ['service'], sections: recordSections },
  'procedure document': { scopes: ['procedure'], sections: ['includeRelations', 'includeKnownIssues', 'includeMissingInfo'] },
  'known issues report': { scopes: ['full workspace', 'site', 'location', 'asset', 'service', 'known issue'], sections: ['includeRelations', 'includeProcedures'] },
  'missing information report': { scopes: ['full workspace', 'site', 'location', 'asset', 'service'], sections: [] },
  'site handover': { scopes: ['site'], sections: recordSections },
  'location overview': { scopes: ['location'], sections: recordSections },
  'vendor summary': { scopes: ['vendor'], sections: supplierSections },
  'license summary': { scopes: ['license'], sections: supplierSections },
  'contract summary': { scopes: ['contract'], sections: supplierSections },
  'renewal report': { scopes: ['full workspace'], sections: ['includeSupportNotes'] },
  'support contact report': { scopes: ['full workspace'], sections: ['includeSupportNotes'] },
  'workspace vendor/license overview': { scopes: ['full workspace'], sections: ['includeSupportNotes'] },
  'network overview': networkRule,
  'vlan/subnet overview': networkRule,
  'switch port summary': networkRule,
  'wifi/ap overview': networkRule,
  'firewall/internet summary': networkRule,
  'network missing information report': networkRule,
  'workspace handover': { scopes: ['full workspace'], sections: recordSections.slice(1) },
}

/** The document type that describes one record of this scope. */
export function documentTypeForScope(scope: string): DocumentTarget {
  const types = Object.keys(documentTypeRules) as DocumentType[]
  const documentType = types.find((type) => documentTypeRules[type].scopes[0] === scope) ?? 'asset fiche'
  return { documentType, scope: documentTypeRules[documentType].scopes[0] }
}

export const scopeCollections = {
  site: 'sites',
  location: 'locations',
  user: 'users',
  asset: 'assets',
  service: 'services',
  procedure: 'procedures',
  'known issue': 'knownIssues',
  vendor: 'vendors',
  license: 'licenses',
  contract: 'contracts',
  network: 'networkObjects',
} as const satisfies Partial<Record<DocumentScope, keyof LocalFirstData>>

/** The live records a scope can point at; empty for the full workspace. */
export function documentScopeRecords(data: LocalFirstData, workspaceId: string, scope: DocumentScope) {
  if (scope === 'full workspace') return []
  return data[scopeCollections[scope]]
    .filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
    .map((item) => ({ id: item.id, name: recordName(item) }))
}

/** Explains why this combination cannot produce a document, or '' when it can. */
export function documentScopeProblem(data: LocalFirstData, options: DocumentOptions) {
  const rule = documentTypeRules[options.documentType]
  if (!rule) return `InfraBinder cannot generate the document type "${options.documentType}".`
  if (!rule.scopes.includes(options.scope)) return `A ${options.documentType} cannot describe the scope "${options.scope}". Choose ${rule.scopes.join(', ')}.`
  if (options.scope === 'full workspace') return ''
  return documentScopeRecords(data, options.workspaceId, options.scope).some((item) => item.id === options.scopeId)
    ? ''
    : `Choose an existing ${options.scope} for this ${options.documentType}.`
}

/** Applies a choice in the generator and moves the scope and record to values that fit the document type. */
export function changeDocumentOptions(data: LocalFirstData, options: DocumentOptions, change: Partial<DocumentOptions>): DocumentOptions {
  const next = { ...options, ...change }
  const { scopes } = documentTypeRules[next.documentType]
  if (!scopes.includes(next.scope)) next.scope = scopes[0]
  const records = documentScopeRecords(data, next.workspaceId, next.scope)
  next.scopeId = records.some((item) => item.id === next.scopeId) ? next.scopeId : records[0]?.id
  return next
}
