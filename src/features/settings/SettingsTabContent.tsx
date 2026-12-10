import type { Workspace } from '../../types'
import type { AppSettings, ReviewDefaultKey } from '../../lib/settings'
import type { SettingsTab } from './SettingsTabs'
import type { SettingsWorkflow } from './useSettingsWorkflow'
import { SettingsPrimaryColumn, SettingsSecondaryColumn } from './SettingsTabContentSections'

export function SettingsTabContent({
  tab,
  workflow,
  workspace,
  settings,
  onRestoreSample,
  onReviewDefaultChange,
  onBackupReminderChange,
  onOpenPackBuilder,
  onOpenTemplates,
  onResetTemplates,
  onExportTemplates,
  onRestoreImportSnapshot,
  onDeleteImportSnapshot,
}: {
  tab: SettingsTab
  workflow: SettingsWorkflow
  workspace: Workspace
  settings: AppSettings
  onRestoreSample: () => void
  onReviewDefaultChange: (key: ReviewDefaultKey, days: number) => void
  onBackupReminderChange: (days: number) => void
  onOpenPackBuilder: () => void
  onOpenTemplates: () => void
  onResetTemplates: () => void
  onExportTemplates: () => void
  onRestoreImportSnapshot: (snapshotId: string) => void
  onDeleteImportSnapshot: (snapshotId: string) => void
}) {
  return (
    <div className={`grid min-w-0 gap-5 ${tab === 'safety' ? 'xl:grid-cols-[360px_1fr]' : ''}`}>
      <SettingsPrimaryColumn
        tab={tab}
        workflow={workflow}
        workspace={workspace}
        settings={settings}
        onBackupReminderChange={onBackupReminderChange}
        onOpenTemplates={onOpenTemplates}
        onResetTemplates={onResetTemplates}
        onExportTemplates={onExportTemplates}
      />
      <SettingsSecondaryColumn
        tab={tab}
        workflow={workflow}
        settings={settings}
        onRestoreSample={onRestoreSample}
        onReviewDefaultChange={onReviewDefaultChange}
        onOpenPackBuilder={onOpenPackBuilder}
        onRestoreImportSnapshot={onRestoreImportSnapshot}
        onDeleteImportSnapshot={onDeleteImportSnapshot}
      />
    </div>
  )
}
