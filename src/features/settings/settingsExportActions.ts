import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { decryptBackupPayload, encryptBackupPayload, isEncryptedBackupPayload } from '../../lib/encryptedBackups'
import { buildDataIntegrityReportMarkdown, scanDataIntegrity, type DataIntegrityReport } from '../../lib/dataIntegrity'
import { buildImportPreview, exportAllData, type ImportPlan, type ImportPreview } from '../../lib/importExport'

type PendingImportDraft = {
  payload: unknown
  preview: ImportPreview
  mode: ImportPlan['mode']
  workspaceId?: string
}

export function buildSettingsExportActions({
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
  setPendingImportDraft,
}: {
  workspace: Workspace
  data: LocalFirstData
  workspaceJson: string
  encryptedPassphrase: string
  encryptedPassphraseConfirm: string
  encryptedImportText: string
  encryptedImportPassphrase: string
  integrityReport: DataIntegrityReport | null
  onExport: (summary: string, workspaceId?: string) => void
  showStatus: (message: string) => void
  setEncryptedError: (error: string) => void
  setEncryptedPassphrase: (passphrase: string) => void
  setEncryptedPassphraseConfirm: (passphrase: string) => void
  setEncryptedImportText: (text: string) => void
  setEncryptedImportPassphrase: (passphrase: string) => void
  setPendingImportDraft: (pending: PendingImportDraft) => void
}) {
  const downloadWorkspaceJson = () => {
    const filename = `${safeFilename(workspace.name)}-workspace-export.json`
    downloadTextFile(filename, workspaceJson, 'application/json;charset=utf-8')
    onExport(`Workspace JSON export generated from Settings: ${filename}`, workspace.id)
    showStatus('Current workspace JSON downloaded')
  }

  const downloadAllJson = () => {
    downloadTextFile('infrabinder-backup.json', JSON.stringify(exportAllData(data), null, 2), 'application/json;charset=utf-8')
    onExport('All-workspaces JSON export generated from Settings', workspace.id)
    showStatus('All local JSON downloaded')
  }

  const downloadEncryptedBackup = async () => {
    setEncryptedError('')
    if (encryptedPassphrase !== encryptedPassphraseConfirm) {
      setEncryptedError('Passphrases do not match.')
      return
    }
    try {
      const encrypted = await encryptBackupPayload(exportAllData(data), encryptedPassphrase)
      downloadTextFile('infrabinder-backup.infrabinder.enc.json', JSON.stringify(encrypted, null, 2), 'application/json;charset=utf-8')
      onExport('Encrypted all-workspaces backup generated from Settings', workspace.id)
      setEncryptedPassphrase('')
      setEncryptedPassphraseConfirm('')
      showStatus('Encrypted backup downloaded')
    } catch (error) {
      setEncryptedError(error instanceof Error ? error.message : 'Encrypted backup failed')
    }
  }

  const prepareEncryptedImport = async () => {
    try {
      const parsed = JSON.parse(encryptedImportText)
      if (!isEncryptedBackupPayload(parsed)) throw new Error('Selected file is not an InfraBinder encrypted backup.')
      const decrypted = await decryptBackupPayload(parsed, encryptedImportPassphrase)
      const preview = buildImportPreview(decrypted, data)
      setPendingImportDraft({ payload: decrypted, preview, mode: preview.scope === 'workspace' ? 'merge-new' : 'single-workspace', workspaceId: preview.workspaces[0]?.id })
      setEncryptedImportText('')
      setEncryptedImportPassphrase('')
      setEncryptedError('')
      showStatus('Encrypted backup decrypted. Review import preview.')
    } catch (error) {
      setEncryptedError(error instanceof Error ? error.message : 'Encrypted import failed')
    }
  }

  const downloadIntegrityReport = () => {
    const report = integrityReport ?? scanDataIntegrity(data)
    const filename = `InfraBinder-Data-Integrity-Report-${safeFilename(workspace.name)}.md`
    downloadTextFile(filename, buildDataIntegrityReportMarkdown(report), 'text/markdown;charset=utf-8')
    onExport(`Data Integrity Report generated from Settings: ${filename}`, workspace.id)
    showStatus('Data Integrity Report downloaded')
  }

  return {
    downloadWorkspaceJson,
    downloadAllJson,
    downloadEncryptedBackup,
    prepareEncryptedImport,
    downloadIntegrityReport,
  }
}
