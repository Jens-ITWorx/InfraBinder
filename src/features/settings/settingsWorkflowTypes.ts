import type { Dispatch, SetStateAction } from 'react'
import type { ImportPlan, ImportPreview, ImportReport } from '../../lib/importExport'
import type { buildStorageStatus } from '../../lib/settings'
import type { buildDataSafetyStatus } from '../../lib/dataSafety'
import type { buildBackupReminder, buildPlatformHealthSummary } from '../../lib/platformReadiness'
import type { DataIntegrityReport } from '../../lib/dataIntegrity'
import type { buildWorkspaceHealthReport } from '../../lib/reports'
import type { savedViewsForWorkspace, tagsForWorkspace } from '../../lib/tags'
import type { buildAttachmentStorageReport } from '../../lib/attachmentStorage'
import type { buildSettingsReportActions } from './settingsReportActions'
import type { buildSettingsAttachmentActions } from './settingsAttachmentActions'
import type { buildSettingsExportActions } from './settingsExportActions'

export type PendingImport = { payload: unknown; preview: ImportPreview; mode: ImportPlan['mode']; workspaceId?: string; report?: ImportReport; error?: string }

export type StorageEstimate = { usage?: number; quota?: number } | null

export type SettingsWorkflow = {
  state: {
    status: string
    importText: string
    importError: string
    encryptedError: string
    encryptedPassphrase: string
    encryptedPassphraseConfirm: string
    encryptedImportText: string
    encryptedImportPassphrase: string
    integrityReport: DataIntegrityReport | null
    newTagName: string
    pendingImport: PendingImport | null
    storageEstimate: StorageEstimate
    attachmentCleanupOpen: boolean
  }
  derived: {
    storageStatus: ReturnType<typeof buildStorageStatus>
    dataSafety: ReturnType<typeof buildDataSafetyStatus>
    backupReminder: ReturnType<typeof buildBackupReminder>
    platformHealth: ReturnType<typeof buildPlatformHealthSummary>
    workspaceHealth: ReturnType<typeof buildWorkspaceHealthReport>
    attachmentStorage: ReturnType<typeof buildAttachmentStorageReport>
    workspaceTags: ReturnType<typeof tagsForWorkspace>
    workspaceSavedViews: ReturnType<typeof savedViewsForWorkspace>
    builtInTemplateCount: number
    customTemplateCount: number
  }
  actions: {
    setImportText: Dispatch<SetStateAction<string>>
    setEncryptedPassphrase: Dispatch<SetStateAction<string>>
    setEncryptedPassphraseConfirm: Dispatch<SetStateAction<string>>
    setEncryptedImportText: Dispatch<SetStateAction<string>>
    setEncryptedImportPassphrase: Dispatch<SetStateAction<string>>
    setNewTagName: Dispatch<SetStateAction<string>>
    setPendingImport: Dispatch<SetStateAction<PendingImport | null>>
    setAttachmentCleanupOpen: Dispatch<SetStateAction<boolean>>
    showStatus: (message: string) => void
    reportActions: ReturnType<typeof buildSettingsReportActions>
    loadImportFile: (file: File | undefined) => void
    loadEncryptedImportFile: (file: File | undefined) => void
    prepareImport: () => void
    confirmImport: () => void
    createTagFromSettings: () => void
    runIntegrityScan: () => void
  } & ReturnType<typeof buildSettingsExportActions> & ReturnType<typeof buildSettingsAttachmentActions>
}
