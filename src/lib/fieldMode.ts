import type { Asset, Location, Procedure } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { byWorkspace, getLocationName, getSiteName } from './workspaceSelectors'
import type { DocumentOptions } from './workspaceTypes'

export type FieldModeSummary = {
  assets: Asset[]
  procedures: Procedure[]
  locations: Location[]
  /** How many records match; the lists above can be shorter. */
  totals: { assets: number; procedures: number; locations: number }
  openCaptures: number
  attachmentTargets: number
}

export const fieldModeListLimit = 8

export function buildFieldModeSummary(data: LocalFirstData, workspaceId: string, query = '', limit = fieldModeListLimit): FieldModeSummary {
  const words = query.trim().toLowerCase().split(/\s+/)
  const matches = (values: unknown[]) => {
    const text = values.join('\n').toLowerCase()
    return words.every((word) => text.includes(word))
  }
  const assets = byWorkspace(data.assets, workspaceId)
    .filter((asset) => matches([asset.name, asset.assetTag, asset.serialNumber, asset.ipAddress, asset.macAddress, asset.brand, asset.model, asset.notes, asset.assetType, asset.locationId && getLocationName(data, asset.locationId)]))
  const procedures = byWorkspace(data.procedures, workspaceId)
    .filter((procedure) => matches([procedure.title, procedure.category, procedure.purpose, procedure.whenToUse, ...procedure.steps, procedure.verification, procedure.escalation]))
  const locations = byWorkspace(data.locations, workspaceId)
    .filter((location) => matches([location.name, location.type, location.floor, location.room, location.notes, getSiteName(data, location.siteId)]))
  const openCaptures = data.captureNotes.filter((note) => note.workspaceId === workspaceId && !note.archivedAt && !['processed', 'dismissed'].includes(note.status)).length
  const totals = { assets: assets.length, procedures: procedures.length, locations: locations.length }
  return {
    assets: assets.slice(0, limit),
    procedures: procedures.slice(0, limit),
    locations: locations.slice(0, limit),
    totals,
    openCaptures,
    attachmentTargets: totals.assets + totals.procedures + totals.locations,
  }
}

export function buildFieldModeDocumentOptions(workspaceId: string, kind: 'asset' | 'procedure' | 'location', id: string): DocumentOptions {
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
    scope: kind,
    scopeId: id,
    documentType: kind === 'asset' ? 'asset fiche' : 'location overview',
    detailLevel: 'compact',
    includeRelations: true,
    includeKnownIssues: true,
    includeProcedures: true,
    includeMissingInfo: true,
    includeSupportNotes: true,
    includeNetworkSummary: true,
  }
}
