import { WorkspacesOverview } from '../features/workspaces/WorkspacesOverview'
import { ArchiveCenterView, SearchView } from '../features/search/SearchViews'
import { CaptureInboxView } from '../features/capture/CaptureViews'
import { AttachmentSection } from '../components/objectDetail/ObjectDetailPrimitives'
import { commandTargetView, openResultTarget } from '../lib/commandPalette'
import type { AppViewRouterProps } from './appViewRouterTypes'
import {
  AssistantView,
  DocumentationCenterView,
  DocumentGeneratorView,
  FieldModeView,
  ImportExportView,
  MissingInfoView,
  PackBuilderView,
  ProfileView,
  SettingsView,
  TemplateLibraryView,
  WorkspaceDashboard,
} from './lazyViews'

export function renderWorkspaceToolView(props: AppViewRouterProps) {
  const {
    view,
    setView,
    data,
    state,
    activeWorkspace,
    scoped,
    appSettings,
    attachmentHandlers,
    captureActions,
    workspaceActions,
    systemActions,
    templateActions,
    documentActions,
    activeSavedViewId,
    onSavedViewApplied,
    onOpenObjectFocus,
    editorActions,
  } = props

  switch (view) {
    case 'workspaces':
      return <WorkspacesOverview activeId={activeWorkspace.id} data={state} settings={appSettings} onOpenWorkspace={props.openWorkspace} onCreateWorkspace={editorActions.createWorkspace} onEditWorkspace={editorActions.editWorkspace} onArchiveWorkspace={editorActions.archiveWorkspace} onDeleteWorkspace={editorActions.deleteWorkspace} onOpenTemplates={() => setView('global-templates')} />
    case 'dashboard':
      return (
        <WorkspaceDashboard
          workspace={activeWorkspace}
          data={data}
          scoped={scoped}
          settings={appSettings}
          attention={props.attention}
          setView={setView}
          onOpenObject={(focus) => onOpenObjectFocus(focus, commandTargetView(focus.objectType))}
          attachmentsSection={<AttachmentSection workspace={activeWorkspace} data={data} linkedObjectType="workspace" linkedObjectId={activeWorkspace.id} handlers={attachmentHandlers} />}
        />
      )
    case 'field-mode':
      return <FieldModeView workspace={activeWorkspace} data={data} onAddCapture={captureActions.addCaptureNote} attachmentHandlers={attachmentHandlers} onOpenAssets={() => setView('assets')} onOpenProcedures={() => setView('procedures')} />
    case 'search':
      return (
        <SearchView
          workspace={activeWorkspace}
          data={data}
          tags={scoped.tags}
          savedViews={scoped.savedViews}
          activeSavedViewId={activeSavedViewId ?? undefined}
          onSavedViewApplied={onSavedViewApplied}
          onSaveView={workspaceActions.saveWorkspaceSearchView}
          onArchiveView={workspaceActions.archiveWorkspaceSearchView}
          onOpenResult={(result) => { const { view: target, ...focus } = openResultTarget(data, result); onOpenObjectFocus(focus, target) }}
        />
      )
    case 'missing-info':
      return <MissingInfoView key={activeWorkspace.id} workspace={activeWorkspace} data={data} onOpenObject={(item) => onOpenObjectFocus({ objectType: item.objectType, objectId: item.objectId }, commandTargetView(item.objectType))} />
    case 'assistant':
      return <AssistantView workspace={activeWorkspace} data={data} onOpenCaptureInbox={() => setView('capture-inbox')} onOpenMissingInfo={() => setView('missing-info')} onOpenDocumentGenerator={() => setView('doc-generator')} />
    case 'doc-generator':
      return <DocumentGeneratorView key={`${activeWorkspace.id}-${props.generatorTarget?.scopeId ?? ''}-${props.generatorTarget?.templateId ?? ''}`} workspace={activeWorkspace} data={data} target={props.generatorTarget} onSaveDocument={documentActions.saveGeneratedDocument} />
    case 'pack-builder':
      return <PackBuilderView key={props.packTemplateId} initialTemplateId={props.packTemplateId} workspace={activeWorkspace} data={state} templates={state.templates} onExport={(summary) => workspaceActions.logExportEvent(summary)} onSavePackRecord={documentActions.savePackRecord} />
    case 'documentation-center':
      return <DocumentationCenterView workspace={activeWorkspace} data={state} objectFocus={props.objectFocus?.objectType === 'Document' ? props.objectFocus : undefined} onArchiveDocument={documentActions.archiveDocumentRecord} onArchivePack={documentActions.archivePackRecord} onRegenerateDocument={documentActions.regenerateDocumentRecord} onMarkReviewed={documentActions.markDocumentReviewedAction} onMarkApproved={documentActions.markDocumentApprovedAction} onRevertDraft={documentActions.revertDocumentToDraftAction} />
    case 'global-templates':
      return <TemplateLibraryView workspace={activeWorkspace} templates={state.templates} onSaveTemplate={templateActions.saveTemplate} onArchiveTemplate={templateActions.archiveTemplate} onDuplicateTemplate={templateActions.duplicateTemplateAction} onUseTemplate={templateActions.useTemplateInWorkspace} onOpenTemplate={props.onOpenTemplate} onCreateWorkspaceFromTemplate={templateActions.createWorkspaceFromTemplateAction} onImportTemplates={templateActions.importTemplates} />
    case 'capture-inbox':
      return <CaptureInboxView workspace={activeWorkspace} data={data} notes={scoped.captureNotes} objectFocus={props.objectFocus?.objectType === 'Capture Note' ? props.objectFocus : undefined} onAddNote={captureActions.addCaptureNote} onLinkObject={captureActions.linkCaptureObject} onConvertKnownIssue={captureActions.convertCaptureToKnownIssue} onConvertProcedure={captureActions.convertCaptureToProcedure} onAddAssetNote={captureActions.addCaptureAsAssetNote} onAddServiceNote={captureActions.addCaptureAsServiceNote} onAddLocationNote={captureActions.addCaptureAsLocationNote} onAddVendorNote={captureActions.addCaptureAsVendorNote} onAddNetworkNote={captureActions.addCaptureAsNetworkNote} onCreateDocumentDraft={captureActions.createCaptureDocumentDraft} onReviewReminder={captureActions.markCaptureAsReviewReminder} onSetStatus={captureActions.setCaptureTriageStatus} onMarkProcessed={captureActions.markCaptureProcessedAction} onDismiss={captureActions.dismissCapture} onBulkDismiss={(ids) => captureActions.applyBulkCaptureAction(ids, { type: 'dismiss' })} onBulkAddTag={(ids, tagId) => captureActions.applyBulkCaptureAction(ids, { type: 'add_tag', tagId })} onBulkAssignObject={(ids, objectId) => captureActions.applyBulkCaptureAction(ids, { type: 'assign_object', objectId })} onBulkReviewReminder={(ids) => captureActions.applyBulkCaptureAction(ids, { type: 'mark_review_reminder' })} onBulkProcessAsNotes={(ids) => captureActions.applyBulkCaptureAction(ids, { type: 'process_as_notes' })} attachmentHandlers={attachmentHandlers} />
    case 'archive-center':
      return <ArchiveCenterView workspace={activeWorkspace} data={data} onRestore={workspaceActions.restoreArchived} />
    case 'settings':
      return <SettingsView workspace={activeWorkspace} data={state} settings={appSettings} onRestoreSample={systemActions.requestSampleRestore} onImport={systemActions.importData} onApplySyncedWorkspace={systemActions.applySyncedWorkspace} onExport={workspaceActions.logExportEvent} onReviewDefaultChange={systemActions.saveReviewDefault} onBackupReminderChange={systemActions.saveBackupReminderDays} onQaEvidenceGenerated={systemActions.markQaEvidenceGenerated} onOpenPackBuilder={() => setView('pack-builder')} onOpenTemplates={() => setView('global-templates')} onResetTemplates={templateActions.resetTemplateLibrary} onExportTemplates={templateActions.exportTemplatesJson} onCreateTag={workspaceActions.createWorkspaceTag} onRestoreImportSnapshot={systemActions.restoreImportSnapshot} onDeleteImportSnapshot={systemActions.deleteImportSnapshotAction} />
    case 'import-export':
      return <ImportExportView workspace={activeWorkspace} data={state} onRestoreSample={systemActions.requestSampleRestore} onImport={systemActions.importData} onImportCsv={systemActions.importCsvData} onExport={workspaceActions.logExportEvent} onOpenPackBuilder={() => setView('pack-builder')} />
    case 'profile':
      return <ProfileView />
    default:
      return null
  }
}
