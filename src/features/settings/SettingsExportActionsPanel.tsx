import type { AuditEvent } from '../../types'
import { ActivityCard } from './SettingsPrimitives'
import type { ImportExportMobileSection } from './settingsImportExportTypes'
import { ExportActionsList, ExportScopeNotice } from './SettingsImportExportSections'

export function ExportActionsPanel({
  mobileSection,
  exportStatus,
  activityEvents,
  onDownloadWorkspaceJson,
  onDownloadAllJson,
  onDownloadWorkspaceCsvPack,
  onDownloadCsvTemplatePack,
  onCopyWorkspaceJson,
  onOpenPackBuilder,
  onRestoreSample,
}: {
  mobileSection: ImportExportMobileSection
  exportStatus: string
  activityEvents: AuditEvent[]
  onDownloadWorkspaceJson: () => void
  onDownloadAllJson: () => void
  onDownloadWorkspaceCsvPack: () => void
  onDownloadCsvTemplatePack: () => void
  onCopyWorkspaceJson: () => void
  onOpenPackBuilder: () => void
  onRestoreSample: () => void
}) {
  return (
    <div className={`rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${mobileSection === 'export' ? 'block' : 'hidden'} md:block`}>
      <ExportActionsList
        onDownloadWorkspaceJson={onDownloadWorkspaceJson}
        onDownloadAllJson={onDownloadAllJson}
        onDownloadWorkspaceCsvPack={onDownloadWorkspaceCsvPack}
        onDownloadCsvTemplatePack={onDownloadCsvTemplatePack}
        onCopyWorkspaceJson={onCopyWorkspaceJson}
        onOpenPackBuilder={onOpenPackBuilder}
        onRestoreSample={onRestoreSample}
      />
      {exportStatus && <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{exportStatus}</div>}
      <ExportScopeNotice />
      <div className="mt-4">
        <ActivityCard events={activityEvents} />
      </div>
    </div>
  )
}
