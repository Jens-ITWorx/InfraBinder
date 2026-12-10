import type { AuditEvent } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { normalizeCommandSnippet } from './commandSnippets'
import { normalizeProcedureRun } from './procedureRuns'
import {
  ensureDocumentVersions,
  normalizeAttachmentDefaults,
  normalizeAuditEvent,
  normalizeCaptureDefaults,
  normalizeDocumentDefaults,
  normalizeDocumentVersionDefaults,
  normalizeEntity,
  normalizeIpAddressRecordDefaults,
  normalizeLocationDefaults,
  normalizeNetworkObjectDefaults,
  normalizePackExportDefaults,
  normalizeRackDefaults,
  normalizeRackUnitDefaults,
  normalizeReviewDefaults,
  normalizeSiteDefaults,
  normalizeTemplateDefaults,
} from './repositoryEntityDefaults'
import {
  deriveAssetMissingFields,
  normalizeAssetQuality,
  normalizeLocationQuality,
  normalizeProcedureQuality,
  normalizeServiceQuality,
  normalizeSiteQuality,
  normalizeWorkspaceQuality,
} from './repositoryQuality'
import { sanitizeRelations } from './repositoryRelations'
import { collections, type Entity } from './repositoryTypes'
import { sanitizeTagIds } from './tags'

export function normalizeInfraData(input: Partial<LocalFirstData>, now = new Date().toISOString()): LocalFirstData {
  const data = collections.reduce((next, collection) => {
    const items = Array.isArray(input[collection]) ? input[collection] : []
    return {
      ...next,
      [collection]: items.map((item) => collection === 'auditEvents' ? normalizeAuditEvent(item as AuditEvent, now) : normalizeEntity(item as Entity, now)),
    }
  }, {} as LocalFirstData)

  data.sites = data.sites.map(normalizeSiteDefaults)
  data.locations = data.locations.map(normalizeLocationDefaults)
  data.workspaces = data.workspaces
    .map((workspace) => workspace.id === 'ws-demo' && workspace.name === 'Sample MSP'
      ? { ...workspace, name: 'MSP Operations' }
      : workspace)
    .map(normalizeReviewDefaults)
  data.sites = data.sites.map(normalizeReviewDefaults)
  data.locations = data.locations.map(normalizeReviewDefaults)
  data.users = data.users.map(normalizeReviewDefaults)
  data.assets = data.assets.map(normalizeReviewDefaults)
  data.services = data.services.map(normalizeReviewDefaults)
  data.procedures = data.procedures.map(normalizeReviewDefaults)
  data.procedureRuns = data.procedureRuns.map((run) => normalizeProcedureRun(run, now))
  data.commandSnippets = data.commandSnippets.map((snippet) => normalizeCommandSnippet(snippet, now))
  data.knownIssues = data.knownIssues.map(normalizeReviewDefaults)
  data.vendors = data.vendors.map(normalizeReviewDefaults)
  data.licenses = data.licenses.map(normalizeReviewDefaults)
  data.contracts = data.contracts.map(normalizeReviewDefaults)
  data.networkObjects = data.networkObjects.map(normalizeNetworkObjectDefaults).map(normalizeReviewDefaults)
  data.ipAddressRecords = data.ipAddressRecords.map(normalizeIpAddressRecordDefaults).map(normalizeReviewDefaults)
  data.racks = data.racks.map(normalizeRackDefaults).map(normalizeReviewDefaults)
  data.rackUnits = data.rackUnits.map(normalizeRackUnitDefaults)
  data.captureNotes = data.captureNotes.map(normalizeCaptureDefaults)
  data.attachments = data.attachments.map(normalizeAttachmentDefaults)
  data.documents = data.documents.map(normalizeDocumentDefaults)
  data.documentVersions = data.documentVersions.map(normalizeDocumentVersionDefaults)
  data.documentVersions = ensureDocumentVersions(data)
  data.packExports = data.packExports.map(normalizePackExportDefaults)
  data.templates = data.templates.map(normalizeTemplateDefaults)
  const sanitized = sanitizeTagIds(sanitizeRelations(data))
  sanitized.sites = sanitized.sites.map((site) => normalizeSiteQuality(site, sanitized))
  sanitized.locations = sanitized.locations.map((location) => normalizeLocationQuality(location, sanitized))
  sanitized.assets = sanitized.assets.map(normalizeAssetQuality)
  sanitized.services = sanitized.services.map(normalizeServiceQuality)
  sanitized.procedures = sanitized.procedures.map(normalizeProcedureQuality)
  sanitized.workspaces = sanitized.workspaces.map((workspace) => normalizeWorkspaceQuality(workspace, sanitized))
  return sanitized
}

export { deriveAssetMissingFields }
