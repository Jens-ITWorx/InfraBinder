import type { LocalFirstData } from '../types/dataContracts'
import { attachmentMetadataForExport } from './attachments'
import { normalizeInfraData } from './repository'
import { createDemoSeedData } from './demoSeed'
import { countImportObjects } from './importExportCounts'
import { assertNoForbiddenSecrets, stripAttachmentBlobs } from './importExportSecrets'
import type { BackupPayload, ImportSummary } from './importExportTypes'

export function exportWorkspaceData(data: LocalFirstData, workspaceId: string): BackupPayload {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  if (!workspace) throw new Error('Workspace not found')
  const scoped: LocalFirstData = {
    workspaces: [workspace],
    sites: data.sites.filter((item) => item.workspaceId === workspaceId),
    locations: data.locations.filter((item) => item.workspaceId === workspaceId),
    users: data.users.filter((item) => item.workspaceId === workspaceId),
    assets: data.assets.filter((item) => item.workspaceId === workspaceId),
    services: data.services.filter((item) => item.workspaceId === workspaceId),
    procedures: data.procedures.filter((item) => item.workspaceId === workspaceId),
    procedureRuns: data.procedureRuns.filter((item) => item.workspaceId === workspaceId),
    commandSnippets: data.commandSnippets.filter((item) => item.workspaceId === workspaceId),
    knownIssues: data.knownIssues.filter((item) => item.workspaceId === workspaceId),
    vendors: data.vendors.filter((item) => item.workspaceId === workspaceId),
    licenses: data.licenses.filter((item) => item.workspaceId === workspaceId),
    contracts: data.contracts.filter((item) => item.workspaceId === workspaceId),
    networkObjects: data.networkObjects.filter((item) => item.workspaceId === workspaceId),
    ipAddressRecords: (data.ipAddressRecords ?? []).filter((item) => item.workspaceId === workspaceId),
    racks: data.racks.filter((item) => item.workspaceId === workspaceId),
    rackUnits: data.rackUnits.filter((item) => item.workspaceId === workspaceId),
    captureNotes: data.captureNotes.filter((item) => item.workspaceId === workspaceId),
    attachments: data.attachments.filter((item) => item.workspaceId === workspaceId).map(attachmentMetadataForExport),
    documents: data.documents.filter((item) => item.workspaceId === workspaceId),
    documentVersions: data.documentVersions.filter((item) => item.workspaceId === workspaceId),
    packExports: data.packExports.filter((item) => item.workspaceId === workspaceId),
    tags: data.tags.filter((item) => item.workspaceId === workspaceId),
    savedViews: data.savedViews.filter((item) => item.workspaceId === workspaceId),
    templates: [],
    auditEvents: data.auditEvents.filter((item) => item.workspaceId === workspaceId),
  }
  return {
    meta: {
      app: 'InfraBinder',
      version: 2,
      exportedAt: new Date().toISOString(),
      scope: 'workspace',
      workspaceId,
      workspaceName: workspace.name,
      included: 'current workspace data only',
      excluded: 'all other workspaces',
    },
    data: scoped,
  }
}

export function exportAllData(data: LocalFirstData): BackupPayload {
  return {
    meta: {
      app: 'InfraBinder',
      version: 2,
      exportedAt: new Date().toISOString(),
      scope: 'all-workspaces',
      included: 'all locally stored workspaces',
      excluded: 'passwords, secrets, API keys and tokens',
    },
    data: stripAttachmentBlobs(data),
  }
}

export function importBackupPayload(payload: unknown): LocalFirstData {
  assertNoForbiddenSecrets(payload)
  if (!payload || typeof payload !== 'object') throw new Error('Import must be a JSON object')
  const candidate = payload as Partial<BackupPayload>
  if (candidate.meta?.app !== 'InfraBinder') throw new Error('Import is not an InfraBinder backup')
  if (!candidate.data || typeof candidate.data !== 'object') throw new Error('Import does not contain data')
  return normalizeInfraData({ ...createDemoSeedData(), ...candidate.data })
}

export function buildImportSummary(payload: unknown): ImportSummary {
  if (!payload || typeof payload !== 'object') throw new Error('Import must be a JSON object')
  const candidate = payload as Partial<BackupPayload>
  const data = importBackupPayload(payload)
  return {
    scope: candidate.meta?.scope ?? 'all-workspaces',
    workspaceName: candidate.meta?.workspaceName,
    workspacesCount: data.workspaces.length,
    totalObjects: countImportObjects(data),
    auditEventsCount: data.auditEvents.length,
    captureNotesCount: data.captureNotes.length,
    replaceMode: 'replace-local-data',
    warnings: [
      'Import replaces the current local InfraBinder data.',
      'Review the source file before importing customer or workspace data.',
      'Secret-like fields and values are rejected before this confirmation step.',
    ],
    data,
  }
}
