import './App.css'
import { AppMainContent } from './app/AppMainContent'
import { AppOverlays } from './app/AppOverlays'
import { AppShell } from './app/AppShell'
import { CommandPalette } from './components/command/CommandPalette'
import { useInfraBinderAppState } from './app/useInfraBinderAppState'
import { useCommandPaletteWorkflow } from './app/useCommandPaletteWorkflow'
import { useConfirmDialogWorkflow } from './app/useConfirmDialogWorkflow'
import { buildAppActionHandlers } from './app/appActionBuilders'
import { useAppUiState } from './app/useAppUiState'
import { applyObjectFocusToUrl } from './app/routes'
import { useEffect } from 'react'

function AppLoadingState() {
  return (
    <section aria-label="Loading workspace" aria-busy="true" className="animate-pulse">
      <div className="mb-5 border-b border-[#dedce8] pb-5">
        <div className="h-8 w-56 rounded-md bg-[#e8e6ef]" />
        <div className="mt-3 h-4 max-w-xl rounded bg-[#eeecf3]" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="h-28 rounded-lg border border-[#e4e2eb] bg-white shadow-sm" />)}
      </div>
      <div className="mt-4 h-80 rounded-lg border border-[#e4e2eb] bg-white shadow-sm" />
      <span className="sr-only">Loading local workspace data</span>
    </section>
  )
}

function App() {
  const ui = useAppUiState()
  const {
    repository,
    state,
    setState,
    dataReady,
    data,
    activeWorkspaceId,
    setActiveWorkspaceId,
    activeWorkspace,
    visibleWorkspaces,
    scoped,
    view,
    setView,
    mobileMenuOpen,
    setMobileMenuOpen,
    saveStatus,
    setSaveStatus,
    appSettings,
    persistSettings,
    patchSettings,
    persistState,
    persistWithAudits,
    persistWithAudit,
    setTransientStatus,
    openWorkspace,
  } = useInfraBinderAppState()
  useEffect(() => applyObjectFocusToUrl(ui.objectFocus), [ui.objectFocus])

  const confirmWorkflow = useConfirmDialogWorkflow({ setSaveStatus })

  const actions = buildAppActionHandlers({
    lifecycle: {
      state,
      persistWithAudit,
      setTransientStatus,
    },
    workspace: {
      state,
      activeWorkspace,
      patchSettings,
      persistWithAudit,
      requestConfirm: confirmWorkflow.requestConfirm,
      setTransientStatus,
    },
    system: {
      state,
      repository,
      appSettings,
      setState,
      setSaveStatus,
      setActiveWorkspaceId,
      setView,
      setMobileMenuOpen,
      setQuickCaptureOpen: ui.setQuickCaptureOpen,
      setEditor: ui.setEditor,
      setCaptureConversion: ui.setCaptureConversion,
      setSampleRestoreState: ui.setSampleRestoreState,
      setSampleRestoreError: ui.setSampleRestoreError,
      requestConfirm: confirmWorkflow.requestConfirm,
      patchSettings,
      persistSettings,
      persistState,
    },
    editor: {
      state,
      activeWorkspaceId,
      captureConversion: ui.captureConversion,
      persistState,
      persistWithAudit,
      persistWithAudits,
      requestEntityConfirm: confirmWorkflow.requestEntityConfirm,
      setActiveWorkspaceId,
      setCaptureConversion: ui.setCaptureConversion,
      setEditor: ui.setEditor,
      setView,
    },
    capture: {
      state,
      activeWorkspace,
      persistWithAudit,
      persistWithAudits,
      setEditor: ui.setEditor,
      setCaptureConversion: ui.setCaptureConversion,
      setTransientStatus,
    },
    attachments: {
      state,
      activeWorkspace,
      persistWithAudit,
      requestConfirm: confirmWorkflow.requestConfirm,
      setTransientStatus,
    },
    templates: {
      state,
      activeWorkspace,
      persistState,
      persistWithAudit,
      requestConfirm: confirmWorkflow.requestConfirm,
      setTransientStatus,
      setActiveWorkspaceId,
      setView,
    },
    documents: {
      state,
      persistState,
      requestConfirm: confirmWorkflow.requestConfirm,
    },
    procedureRuns: {
      state,
      persistWithAudit,
      setTransientStatus,
    },
    commandSnippets: {
      state,
      persistWithAudit,
      requestConfirm: confirmWorkflow.requestConfirm,
      setTransientStatus,
    },
  })

  const commandPalette = useCommandPaletteWorkflow({
    setView,
    openWorkspace,
    setObjectFocus: ui.setObjectFocus,
    setActiveSavedViewId: ui.setActiveSavedViewId,
    setTransientStatus,
    quickCreate: {
      asset: actions.editorActions.createAsset,
      capture: () => ui.setQuickCaptureOpen(true),
      procedure: actions.editorActions.createProcedure,
      knownIssue: actions.editorActions.createKnownIssue,
      networkObject: actions.editorActions.createNetworkObject,
      vendor: actions.editorActions.createVendor,
    },
  })

  const content = dataReady ? (
    <AppMainContent
      view={view}
      setView={setView}
      data={data}
      state={state}
      activeWorkspace={activeWorkspace}
      scoped={scoped}
      appSettings={appSettings}
      attachmentHandlers={actions.attachmentHandlers}
      lifecycleHandlers={actions.lifecycleHandlers}
      openWorkspace={openWorkspace}
      editorActions={actions.editorActions}
      captureActions={actions.captureActions}
      workspaceActions={actions.workspaceActions}
      systemActions={actions.systemActions}
      templateActions={actions.templateActions}
      documentActions={actions.documentActions}
      procedureRunActions={actions.procedureRunActions}
      commandSnippetActions={actions.commandSnippetActions}
      activeSavedViewId={ui.activeSavedViewId}
      onSavedViewApplied={() => ui.setActiveSavedViewId(null)}
      objectFocus={ui.objectFocus}
      setObjectFocus={ui.setObjectFocus}
      setTransientStatus={setTransientStatus}
    />
  ) : <AppLoadingState />

  return (
    <AppShell
      activeWorkspace={activeWorkspace}
      visibleWorkspaces={visibleWorkspaces}
      view={view}
      setView={setView}
      openWorkspace={openWorkspace}
      mobileMenuOpen={mobileMenuOpen}
      setMobileMenuOpen={setMobileMenuOpen}
      saveStatus={saveStatus}
      sampleRestoreState={ui.sampleRestoreState}
      onQuickAdd={() => ui.setQuickCaptureOpen(true)}
      onOpenCommandPalette={() => commandPalette.setOpen(true)}
      content={content}
    >
      <CommandPalette
        open={commandPalette.open}
        data={state}
        activeWorkspace={activeWorkspace}
        recentCommandIds={commandPalette.recentCommandIds}
        recentCommandItems={commandPalette.recentCommandItems}
        onClose={() => commandPalette.setOpen(false)}
        onRunCommand={commandPalette.runCommand}
      />
      <AppOverlays
        activeWorkspace={activeWorkspace}
        state={state}
        scoped={scoped}
        quickCaptureOpen={ui.quickCaptureOpen}
        setQuickCaptureOpen={ui.setQuickCaptureOpen}
        setView={setView}
        captureActions={actions.captureActions}
        sampleRestoreState={ui.sampleRestoreState}
        sampleRestoreError={ui.sampleRestoreError}
        systemActions={actions.systemActions}
        confirmDialog={confirmWorkflow.confirmDialog}
        onCancelConfirm={confirmWorkflow.cancelConfirm}
        onApplyConfirm={confirmWorkflow.applyConfirm}
        editor={ui.editor}
        setEditor={ui.setEditor}
        editorActions={actions.editorActions}
      />
    </AppShell>
  )
}

export default App
