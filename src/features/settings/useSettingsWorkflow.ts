import { useEffect, useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { buildImportPreview, exportWorkspaceData, type ImportPlan, type ImportReport } from '../../lib/importExport'
import { buildStorageStatus, detectStorageMode, type AppSettings } from '../../lib/settings'
import { buildDataSafetyStatus } from '../../lib/dataSafety'
import { buildBackupReminder, buildPlatformHealthSummary } from '../../lib/platformReadiness'
import { scanDataIntegrity, type DataIntegrityReport } from '../../lib/dataIntegrity'
import { buildWorkspaceHealthReport } from '../../lib/reports'
import { savedViewsForWorkspace, tagsForWorkspace } from '../../lib/tags'
import { listAttachmentBlobRecords, type AttachmentBlobRecord } from '../../lib/attachmentBlobStore'
import { buildAttachmentStorageReport } from '../../lib/attachmentStorage'
import { importModeLabel } from './importMode'
import { buildSettingsReportActions } from './settingsReportActions'
import { buildSettingsAttachmentActions } from './settingsAttachmentActions'
import { buildSettingsExportActions } from './settingsExportActions'
import type { PendingImport, SettingsWorkflow, StorageEstimate } from './settingsWorkflowTypes'
import { loadTextFile } from './settingsWorkflowFileReaders'
export type { PendingImport, SettingsWorkflow } from './settingsWorkflowTypes'

export function useSettingsWorkflow({
  workspace,
  data,
  settings,
  onImport,
  onExport,
  onQaEvidenceGenerated,
  onCreateTag,
}: {
  workspace: Workspace
  data: LocalFirstData
  settings: AppSettings
  onImport: (payload: unknown, plan: ImportPlan) => ImportReport
  onExport: (summary: string, workspaceId?: string) => void
  onQaEvidenceGenerated: () => void
  onCreateTag: (name: string) => void
}): SettingsWorkflow {
  const [status, setStatus] = useState('')
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')
  const [encryptedError, setEncryptedError] = useState('')
  const [encryptedPassphrase, setEncryptedPassphrase] = useState('')
  const [encryptedPassphraseConfirm, setEncryptedPassphraseConfirm] = useState('')
  const [encryptedImportText, setEncryptedImportText] = useState('')
  const [encryptedImportPassphrase, setEncryptedImportPassphrase] = useState('')
  const [integrityReport, setIntegrityReport] = useState<DataIntegrityReport | null>(null)
  const [newTagName, setNewTagName] = useState('')
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const [storageEstimate, setStorageEstimate] = useState<StorageEstimate>(null)
  const [attachmentBlobRecords, setAttachmentBlobRecords] = useState<AttachmentBlobRecord[]>([])
  const [attachmentCleanupOpen, setAttachmentCleanupOpen] = useState(false)

  const storageStatus = buildStorageStatus(data, settings, detectStorageMode())
  const dataSafety = buildDataSafetyStatus(data, settings, new Date().toISOString(), storageEstimate)
  const backupReminder = buildBackupReminder(settings, new Date().toISOString())
  const platformHealth = buildPlatformHealthSummary(data, settings, new Date().toISOString(), storageEstimate)
  const workspaceHealth = buildWorkspaceHealthReport(data, workspace.id, settings, new Date().toISOString(), storageEstimate)
  const attachmentStorage = buildAttachmentStorageReport(data, attachmentBlobRecords)
  const workspaceTags = tagsForWorkspace(data, workspace.id)
  const workspaceSavedViews = savedViewsForWorkspace(data, workspace.id)
  const workspaceBackup = exportWorkspaceData(data, workspace.id)
  const workspaceJson = JSON.stringify(workspaceBackup, null, 2)
  const builtInTemplateCount = data.templates.filter((template) => template.isBuiltIn && !template.archivedAt).length
  const customTemplateCount = data.templates.filter((template) => !template.isBuiltIn && !template.archivedAt).length

  useEffect(() => {
    if (!navigator.storage?.estimate) return
    void navigator.storage.estimate().then((estimate) => setStorageEstimate({ usage: estimate.usage, quota: estimate.quota })).catch(() => setStorageEstimate(null))
  }, [])

  useEffect(() => {
    void listAttachmentBlobRecords().then(setAttachmentBlobRecords).catch(() => setAttachmentBlobRecords([]))
  }, [data.attachments])

  const showStatus = (message: string) => {
    setStatus(message)
    window.setTimeout(() => setStatus(''), 2000)
  }

  const reportActions = buildSettingsReportActions({
    workspace,
    data,
    settings,
    storageEstimate,
    onExport,
    onQaEvidenceGenerated,
    showStatus,
  })

  const exportActions = buildSettingsExportActions({
    workspace,
    data,
    workspaceJson,
    encryptedPassphrase,
    encryptedPassphraseConfirm,
    encryptedImportText,
    encryptedImportPassphrase,
    integrityReport,
    onExport,
    showStatus,
    setEncryptedError,
    setEncryptedPassphrase,
    setEncryptedPassphraseConfirm,
    setEncryptedImportText,
    setEncryptedImportPassphrase,
    setPendingImportDraft: (draft) => setPendingImport(draft),
  })

  const attachmentActions = buildSettingsAttachmentActions({
    attachmentStorage,
    setAttachmentBlobRecords,
    setAttachmentCleanupOpen,
    showStatus,
  })

  const loadImportFile = (file: File | undefined) => {
    loadTextFile(file, setImportText, () => setImportError('Could not read selected file'))
  }

  const loadEncryptedImportFile = (file: File | undefined) => {
    loadTextFile(file, setEncryptedImportText, () => setEncryptedError('Could not read selected encrypted backup'))
  }

  const prepareImport = () => {
    try {
      const parsed = JSON.parse(importText)
      const preview = buildImportPreview(parsed, data)
      setPendingImport({ payload: parsed, preview, mode: preview.scope === 'workspace' ? 'merge-new' : 'single-workspace', workspaceId: preview.workspaces[0]?.id })
      setImportError('')
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Import failed')
    }
  }

  const confirmImport = () => {
    if (!pendingImport) return
    const report = onImport(pendingImport.payload, { mode: pendingImport.mode, workspaceId: pendingImport.workspaceId })
    setPendingImport({ ...pendingImport, report })
    setImportText('')
    setImportError('')
    showStatus(`${importModeLabel(report.mode)} complete: ${report.importedCount} imported, ${report.skippedCount} skipped`)
  }

  const createTagFromSettings = () => {
    if (!newTagName.trim()) return
    onCreateTag(newTagName)
    setNewTagName('')
    showStatus('Tag saved locally')
  }

  const runIntegrityScan = () => {
    const report = scanDataIntegrity(data)
    setIntegrityReport(report)
    showStatus(report.items.length ? `Integrity scan found ${report.items.length} issues` : 'Integrity scan passed')
  }

  return {
    state: {
      status,
      importText,
      importError,
      encryptedError,
      encryptedPassphrase,
      encryptedPassphraseConfirm,
      encryptedImportText,
      encryptedImportPassphrase,
      integrityReport,
      newTagName,
      pendingImport,
      storageEstimate,
      attachmentCleanupOpen,
    },
    derived: {
      storageStatus,
      dataSafety,
      backupReminder,
      platformHealth,
      workspaceHealth,
      attachmentStorage,
      workspaceTags,
      workspaceSavedViews,
      builtInTemplateCount,
      customTemplateCount,
    },
    actions: {
      setImportText,
      setEncryptedPassphrase,
      setEncryptedPassphraseConfirm,
      setEncryptedImportText,
      setEncryptedImportPassphrase,
      setNewTagName,
      setPendingImport,
      setAttachmentCleanupOpen,
      showStatus,
      reportActions,
      ...exportActions,
      ...attachmentActions,
      loadImportFile,
      loadEncryptedImportFile,
      prepareImport,
      confirmImport,
      createTagFromSettings,
      runIntegrityScan,
    },
  }
}
