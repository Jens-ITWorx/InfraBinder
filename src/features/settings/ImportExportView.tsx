import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { ImportPlan, ImportReport } from '../../lib/importExport'
import type { CsvImportOptions, CsvImportProfile, CsvImportReport, CsvImportType } from '../../lib/csvImport'
import { PageHeader } from '../../components/panels/PageHeader'
import { ImportConfirmDialog } from './ImportConfirmDialog'
import {
  CsvImportPanel,
  ExportActionsPanel,
  ImportExportMobileTabs,
  JsonImportPanel,
  WorkspaceExportPreviewPanel,
} from './SettingsImportExportPanels'
import { useImportExportWorkflow } from './useImportExportWorkflow'

export function ImportExportView({
  workspace,
  data,
  onRestoreSample,
  onImport,
  onImportCsv,
  onExport,
  onOpenPackBuilder,
}: {
  workspace: Workspace
  data: LocalFirstData
  onRestoreSample: () => void
  onImport: (payload: unknown, plan: ImportPlan) => Promise<ImportReport>
  onImportCsv: (importType: CsvImportType, csv: string, workspaceId: string, profile: CsvImportProfile, options?: CsvImportOptions) => CsvImportReport
  onExport: (summary: string, workspaceId?: string) => void
  onOpenPackBuilder: () => void
}) {
  const { actions, state } = useImportExportWorkflow({
    workspace,
    data,
    onImport,
    onImportCsv,
    onExport,
    onOpenPackBuilder,
  })

  return (
    <section>
      <PageHeader title="Import / Export" description={`Export, import and restore local documentation for ${workspace.name}.`} />
      <ImportExportMobileTabs mobileSection={state.mobileSection} onSectionChange={actions.setMobileSection} />
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <ExportActionsPanel
            mobileSection={state.mobileSection}
            exportStatus={state.exportStatus}
            activityEvents={state.activityEvents}
            onDownloadWorkspaceJson={actions.downloadWorkspaceJson}
            onDownloadAllJson={actions.downloadAllJson}
            onDownloadWorkspaceCsvPack={actions.downloadWorkspaceCsvPack}
            onDownloadCsvTemplatePack={actions.downloadCsvTemplatePack}
            onCopyWorkspaceJson={actions.copyWorkspaceJson}
            onOpenPackBuilder={actions.openPackBuilder}
            onRestoreSample={onRestoreSample}
          />
          <JsonImportPanel
            mobileSection={state.mobileSection}
            importText={state.importText}
            importError={state.importError}
            onImportTextChange={actions.setImportText}
            onLoadImportFile={actions.loadImportFile}
            onPreviewImport={actions.previewImport}
          />
          <CsvImportPanel
            workspace={workspace}
            mobileSection={state.mobileSection}
            csvProfile={state.csvProfile}
            effectiveCsvImportType={state.effectiveCsvImportType}
            csvText={state.csvText}
            csvMapping={state.csvMapping}
            csvSourceHeaders={state.csvSourceHeaders}
            csvFieldDefinitions={state.csvFieldDefinitions}
            csvPreview={state.csvPreview}
            csvResult={state.csvResult}
            onCsvProfileChange={actions.setCsvProfile}
            onCsvImportTypeChange={actions.setCsvImportType}
            onCsvTextChange={actions.setCsvText}
            onCsvMappingClear={() => actions.setCsvMapping({})}
            onLoadCsvFile={actions.loadCsvFile}
            onSuggestCsvMapping={actions.suggestCsvMapping}
            onUpdateCsvMapping={actions.updateCsvMapping}
            onApplyCsv={actions.applyCsv}
          />
        </div>
        <WorkspaceExportPreviewPanel
          workspace={workspace}
          mobileSection={state.mobileSection}
          workspaceBackup={state.workspaceBackup}
          exportData={state.exportData}
          showRawExport={state.showRawExport}
          onToggleRawExport={actions.toggleRawExport}
        />
      </div>
      {state.pendingImport && (
        <ImportConfirmDialog
          pending={state.pendingImport}
          onChange={(patch) => actions.setPendingImport((current) => current ? { ...current, ...patch } : current)}
          onCancel={() => actions.setPendingImport(null)}
          onConfirm={actions.confirmImport}
        />
      )}
    </section>
  )
}
