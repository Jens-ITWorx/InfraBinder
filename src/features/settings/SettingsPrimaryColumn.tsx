import type { Workspace } from '../../types'
import type { AppSettings } from '../../lib/settings'
import { DataSafetyPanel, ReportingInsightsPanel } from './SettingsSafetyPanels'
import { SettingsOverviewTab, SettingsTemplatesTab } from './SettingsTabSections'
import type { SettingsTab } from './SettingsTabs'
import type { SettingsWorkflow } from './useSettingsWorkflow'

export function SettingsPrimaryColumn({
  tab,
  workflow,
  workspace,
  settings,
  onBackupReminderChange,
  onOpenTemplates,
  onResetTemplates,
  onExportTemplates,
}: {
  tab: SettingsTab
  workflow: SettingsWorkflow
  workspace: Workspace
  settings: AppSettings
  onBackupReminderChange: (days: number) => void
  onOpenTemplates: () => void
  onResetTemplates: () => void
  onExportTemplates: () => void
}) {
  const { state, derived, actions } = workflow
  return (
    <div className="min-w-0 space-y-4">
      {tab === 'overview' && (
        <SettingsOverviewTab
          workspace={workspace}
          storageStatus={derived.storageStatus}
          storageEstimate={state.storageEstimate}
          dataSafety={derived.dataSafety}
          platformHealth={derived.platformHealth}
          attachmentStorage={derived.attachmentStorage}
          onRefreshAttachmentStorage={actions.refreshAttachmentStorage}
          onOpenAttachmentCleanup={() => actions.setAttachmentCleanupOpen(true)}
        />
      )}

      {tab === 'safety' && (
        <>
          <DataSafetyPanel
            dataSafety={derived.dataSafety}
            storageEstimate={state.storageEstimate}
            settings={settings}
            backupReminder={derived.backupReminder}
            onBackupReminderChange={onBackupReminderChange}
            onDownloadDataSafetyReport={actions.reportActions.downloadDataSafetyReport}
            onDownloadQaEvidenceReport={actions.reportActions.downloadQaEvidenceReport}
          />
          <ReportingInsightsPanel
            workspace={workspace}
            workspaceHealth={derived.workspaceHealth}
            onDownloadWorkspaceHealthReport={actions.reportActions.downloadWorkspaceHealthReport}
            onDownloadAssetLifecycleReport={actions.reportActions.downloadAssetLifecycleReport}
            onDownloadExposureReport={actions.reportActions.downloadExposureReport}
            onDownloadAuditActivityReport={actions.reportActions.downloadAuditActivityReport}
          />
        </>
      )}

      {tab === 'templates' && (
        <SettingsTemplatesTab
          workspace={workspace}
          workspaceTags={derived.workspaceTags}
          workspaceSavedViews={derived.workspaceSavedViews}
          builtInTemplateCount={derived.builtInTemplateCount}
          customTemplateCount={derived.customTemplateCount}
          newTagName={state.newTagName}
          onNewTagNameChange={actions.setNewTagName}
          onCreateTag={actions.createTagFromSettings}
          onOpenTemplates={onOpenTemplates}
          onExportTemplates={onExportTemplates}
          onResetTemplates={onResetTemplates}
        />
      )}
    </div>
  )
}
