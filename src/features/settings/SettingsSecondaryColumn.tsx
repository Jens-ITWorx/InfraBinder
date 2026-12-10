import type { AppSettings, ReviewDefaultKey } from '../../lib/settings'
import { SettingsAdvancedTab } from './SettingsTabSections'
import type { SettingsTab } from './SettingsTabs'
import type { SettingsWorkflow } from './useSettingsWorkflow'
import {
  BackupRestorePanel,
  DataIntegrityPanel,
  EncryptedBackupsPanel,
  ImportSnapshotsPanel,
  SettingsJsonImportPanel,
} from './SettingsSafetyPanels'

export function SettingsSecondaryColumn({
  tab,
  workflow,
  settings,
  onRestoreSample,
  onReviewDefaultChange,
  onOpenPackBuilder,
  onRestoreImportSnapshot,
  onDeleteImportSnapshot,
}: {
  tab: SettingsTab
  workflow: SettingsWorkflow
  settings: AppSettings
  onRestoreSample: () => void
  onReviewDefaultChange: (key: ReviewDefaultKey, days: number) => void
  onOpenPackBuilder: () => void
  onRestoreImportSnapshot: (snapshotId: string) => void
  onDeleteImportSnapshot: (snapshotId: string) => void
}) {
  const { state, actions } = workflow
  return (
    <div className="min-w-0 space-y-4">
      {tab === 'safety' && (
        <>
          <BackupRestorePanel
            onDownloadAllJson={actions.downloadAllJson}
            onDownloadWorkspaceJson={actions.downloadWorkspaceJson}
            onOpenPackBuilder={onOpenPackBuilder}
            onRestoreSample={onRestoreSample}
          />
          <EncryptedBackupsPanel
            encryptedPassphrase={state.encryptedPassphrase}
            encryptedPassphraseConfirm={state.encryptedPassphraseConfirm}
            encryptedImportText={state.encryptedImportText}
            encryptedImportPassphrase={state.encryptedImportPassphrase}
            encryptedError={state.encryptedError}
            onEncryptedPassphraseChange={actions.setEncryptedPassphrase}
            onEncryptedPassphraseConfirmChange={actions.setEncryptedPassphraseConfirm}
            onEncryptedImportTextChange={actions.setEncryptedImportText}
            onEncryptedImportPassphraseChange={actions.setEncryptedImportPassphrase}
            onLoadEncryptedImportFile={actions.loadEncryptedImportFile}
            onDownloadEncryptedBackup={() => void actions.downloadEncryptedBackup()}
            onPrepareEncryptedImport={() => void actions.prepareEncryptedImport()}
          />
        </>
      )}

      {tab === 'import' && (
        <>
          <ImportSnapshotsPanel
            settings={settings}
            onRestoreImportSnapshot={onRestoreImportSnapshot}
            onDeleteImportSnapshot={onDeleteImportSnapshot}
          />
          <DataIntegrityPanel
            integrityReport={state.integrityReport}
            onRunIntegrityScan={actions.runIntegrityScan}
            onDownloadIntegrityReport={actions.downloadIntegrityReport}
          />
          <SettingsJsonImportPanel
            importText={state.importText}
            importError={state.importError}
            onImportTextChange={actions.setImportText}
            onLoadImportFile={actions.loadImportFile}
            onPrepareImport={actions.prepareImport}
          />
        </>
      )}

      {tab === 'advanced' && (
        <SettingsAdvancedTab settings={settings} onReviewDefaultChange={onReviewDefaultChange} />
      )}
    </div>
  )
}
