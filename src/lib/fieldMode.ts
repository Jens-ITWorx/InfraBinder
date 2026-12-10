import type { Asset, Procedure } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { byWorkspace } from './workspaceSelectors'
import type { DocumentOptions } from './workspaceTypes'

export type FieldModeSummary = {
  assets: Asset[]
  procedures: Procedure[]
  openCaptures: number
  attachmentTargets: number
}

export function buildFieldModeSummary(data: LocalFirstData, workspaceId: string, query = ''): FieldModeSummary {
  const normalizedQuery = query.trim().toLowerCase()
  const matches = (values: unknown[]) => !normalizedQuery || values.some((value) => String(value ?? '').toLowerCase().includes(normalizedQuery))
  const assets = byWorkspace(data.assets, workspaceId)
    .filter((asset) => matches([asset.name, asset.assetTag, asset.serialNumber, asset.ipAddress, asset.notes, asset.assetType]))
    .slice(0, 8)
  const procedures = byWorkspace(data.procedures, workspaceId)
    .filter((procedure) => matches([procedure.title, procedure.category, procedure.purpose, procedure.whenToUse, procedure.verification, procedure.escalation]))
    .slice(0, 8)
  const openCaptures = data.captureNotes.filter((note) => note.workspaceId === workspaceId && !note.archivedAt && !['processed', 'dismissed'].includes(note.status)).length
  const attachmentTargets = assets.length + procedures.length
  return { assets, procedures, openCaptures, attachmentTargets }
}

export function buildFieldModeDocumentOptions(workspaceId: string, kind: 'asset' | 'procedure', id: string): DocumentOptions {
  if (kind === 'procedure') {
    return {
      workspaceId,
      scope: 'procedure',
      scopeId: id,
      documentType: 'procedure document',
      detailLevel: 'compact',
      includeRelations: true,
      includeKnownIssues: true,
      includeProcedures: false,
      includeMissingInfo: true,
      includeSupportNotes: true,
      includeNetworkSummary: false,
    }
  }
  return {
    workspaceId,
    scope: 'asset',
    scopeId: id,
    documentType: 'asset fiche',
    detailLevel: 'compact',
    includeRelations: true,
    includeKnownIssues: true,
    includeProcedures: true,
    includeMissingInfo: true,
    includeSupportNotes: true,
    includeNetworkSummary: true,
  }
}
