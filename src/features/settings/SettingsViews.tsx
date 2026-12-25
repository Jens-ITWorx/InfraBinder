import { BackupNavigation } from '../shared/backupNavigation'
import { useContext, useEffect, useState } from 'react'
import type { LocalFirstData } from '../../types/dataContracts'
import type { Workspace } from '../../types'
import type { ImportPlan, ImportReport } from '../../lib/importExport'
import type { AppSettings, ReviewDefaultKey } from '../../lib/settings'
import { SettingsTabs, type SettingsTab } from './SettingsTabs'
import { ImportConfirmDialog } from './ImportConfirmDialog'
import { AttachmentCleanupDialog } from './AttachmentCleanupDialog'
import { SettingsHeader } from './SettingsHeader'
import { SettingsTabContent } from './SettingsTabContent'
import { useSettingsWorkflow } from './useSettingsWorkflow'
import { WorkspaceSyncPanel } from './WorkspaceSyncPanel'

export function SettingsView({
  workspace,
  data,
  settings,
  onRestoreSample,
  onImport,
  onApplySyncedWorkspace,
  onExport,
  onReviewDefaultChange,
  onBackupReminderChange,
  onQaEvidenceGenerated,
  onOpenPackBuilder,
  onOpenTemplates,
  onResetTemplates,
  onExportTemplates,
  onCreateTag,
  onRestoreImportSnapshot,
  onDeleteImportSnapshot,
}: {
  workspace: Workspace
  data: LocalFirstData
  settings: AppSettings
  onRestoreSample: () => void
  onImport: (payload: unknown, plan: ImportPlan) => Promise<ImportReport>
  onApplySyncedWorkspace: (data: LocalFirstData, workspaceId: string) => Promise<void>
  onExport: (summary: string, workspaceId?: string) => void
  onReviewDefaultChange: (key: ReviewDefaultKey, days: number) => void
  onBackupReminderChange: (days: number) => void
  onQaEvidenceGenerated: () => void
  onOpenPackBuilder: () => void
  onOpenTemplates: () => void
  onResetTemplates: () => void
  onExportTemplates: () => void
  onCreateTag: (name: string) => void
  onRestoreImportSnapshot: (snapshotId: string) => void
  onDeleteImportSnapshot: (snapshotId: string) => void
}) {
  const { request } = useContext(BackupNavigation)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(request ? 'safety' : 'overview')
  useEffect(() => {
    if (request) setSettingsTab('safety')
  }, [request])
  const workflow = useSettingsWorkflow({
    workspace,
    data,
    settings,
    onImport,
    onExport,
    onQaEvidenceGenerated,
    onCreateTag,
  })
  const { state, derived, actions } = workflow

  return (
    <section>
      <SettingsHeader workspaceName={workspace.name} dataSafety={derived.dataSafety} status={state.status} onOpenBackup={() => setSettingsTab('safety')} />
      <div className="grid items-start gap-4 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <SettingsTabs active={settingsTab} onChange={setSettingsTab} />
        <div className="min-w-0">
          <SettingsTabContent
            tab={settingsTab}
            workflow={workflow}
            workspace={workspace}
            settings={settings}
            onRestoreSample={onRestoreSample}
            onReviewDefaultChange={onReviewDefaultChange}
            onBackupReminderChange={onBackupReminderChange}
            onOpenPackBuilder={onOpenPackBuilder}
            onOpenTemplates={onOpenTemplates}
            onResetTemplates={onResetTemplates}
            onExportTemplates={onExportTemplates}
            onRestoreImportSnapshot={onRestoreImportSnapshot}
            onDeleteImportSnapshot={onDeleteImportSnapshot}
          />
          {settingsTab === 'advanced' && <div className="mt-5"><WorkspaceSyncPanel workspace={workspace} data={data} onApply={onApplySyncedWorkspace} /></div>}
        </div>
      </div>

      {state.pendingImport && (
        <ImportConfirmDialog
          pending={state.pendingImport}
          onChange={(patch) => actions.setPendingImport((current) => current ? { ...current, ...patch } : current)}
          onCancel={() => actions.setPendingImport(null)}
          onConfirm={actions.confirmImport}
        />
      )}
      {state.attachmentCleanupOpen && (
        <AttachmentCleanupDialog
          orphanedCount={derived.attachmentStorage.orphanedBlobIds.length}
          onCancel={() => { actions.setAttachmentCleanupOpen(false); actions.showStatus('Attachment cleanup cancelled') }}
          onConfirm={actions.cleanupOrphanedAttachmentBlobs}
        />
      )}
    </section>
  )
}
