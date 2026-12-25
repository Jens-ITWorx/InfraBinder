import type { LocalFirstData } from '../types/dataContracts'
import { normalizeInfraData } from './repository'
import { countImportObjects } from './importExportCounts'
import { assertNoSecretFields, stripAttachmentBlobs } from './importExportSecrets'
import { BACKUP_VERSION, previewCollections, type BackupPayload, type ImportSummary } from './importExportTypes'
import { extractWorkspaceData } from './workspaceInjection'

export function exportWorkspaceData(data: LocalFirstData, workspaceId: string): BackupPayload {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  if (!workspace) throw new Error('Workspace not found')
  const scoped = stripAttachmentBlobs({ templates: [], ...extractWorkspaceData(data, workspaceId) } as unknown as LocalFirstData)
  return {
    meta: {
      app: 'InfraBinder',
      version: BACKUP_VERSION,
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
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      scope: 'all-workspaces',
      included: 'all locally stored workspaces',
      excluded: 'passwords, secrets, API keys and tokens',
    },
    data: stripAttachmentBlobs(data),
  }
}

export function importBackupPayload(payload: unknown): LocalFirstData {
  assertNoSecretFields(payload)
  if (!payload || typeof payload !== 'object') throw new Error('Import must be a JSON object')
  const candidate = payload as Partial<BackupPayload>
  if (candidate.meta?.app !== 'InfraBinder') throw new Error('Import is not an InfraBinder backup')
  if (Number(candidate.meta.version) > BACKUP_VERSION) throw new Error('This backup was made by a newer version of InfraBinder. Update this app first; nothing was imported.')
  if (!candidate.data || typeof candidate.data !== 'object') throw new Error('Import does not contain data')
  const source = candidate.data as unknown as Record<string, unknown>
  const complete = Object.fromEntries(previewCollections.map((collection) => {
    const items = source[collection] ?? []
    if (!Array.isArray(items) || items.some((item) => !item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string')) {
      throw new Error(`Import is damaged: "${collection}" is not a list of records. Nothing was imported.`)
    }
    return [collection, items]
  })) as unknown as LocalFirstData
  if (!complete.workspaces.length) throw new Error('Import does not contain a workspace')
  return normalizeInfraData(stripAttachmentBlobs(complete))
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
      'Files with password or token fields are rejected before this confirmation step.',
    ],
    data,
  }
}
