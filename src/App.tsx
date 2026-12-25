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
import { useEffect, useMemo } from 'react'
import { buildAttentionModel } from './lib/attention'
import { applySystemState } from './theme/theme'

function AppLoadingState() {
  return (
    <section aria-label="Loading workspace" aria-busy="true" className="animate-pulse">
      <div className="mb-6 border-b border-slate-200 pb-5">
        <div className="h-3 w-40 rounded-sm bg-slate-100" />
        <div className="mt-3 h-7 w-72 rounded-sm bg-slate-100" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <div className="ib-frame h-[26rem]" />
        <div className="ib-frame h-[26rem]" />
      </div>
      <span className="sr-only">Loading local workspace data</span>
    </section>
  )
}

function StorageUnreadable() {
  return (
    <section className="ib-frame max-w-2xl p-6" data-testid="storage-unreadable">
      <h1 className="text-xl font-semibold text-slate-950">Your local data could not be read</h1>
      <p role="alert" className="mt-2 text-sm leading-6 text-slate-700">The browser did not give access to the stored workspaces. Nothing was overwritten. This usually passes after closing other tabs with InfraBinder or restarting the browser.</p>
      <p className="mt-2 text-sm leading-6 text-slate-700">Do not clear the site data of this page: that would delete the workspaces.</p>
      <button type="button" className="ib-primary-button mt-4 px-4 py-2" onClick={() => window.location.reload()}>Try again</button>
    </section>
  )
}

function App() {
  const ui = useAppUiState()
  const {
    state,
    loadState,
    offline,
    saveFailed,
    retrySave,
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
    appSettings,
    persistSettings,
    persistImportSnapshots,
    patchSettings,
    persistState,
    persistWithAudits,
    persistWithAudit,
    setTransientStatus,
    openWorkspace,
  } = useInfraBinderAppState()
  const dataReady = loadState === 'ready'
  useEffect(() => applyObjectFocusToUrl(ui.objectFocus), [ui.objectFocus])
  const attention = useMemo(
    () => (dataReady && activeWorkspace ? buildAttentionModel(data, activeWorkspace.id, appSettings) : null),
    [dataReady, data, activeWorkspace, appSettings],
  )
  useEffect(() => applySystemState(attention?.state ?? 'calm'), [attention?.state])

  const confirmWorkflow = useConfirmDialogWorkflow({ setTransientStatus })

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
      appSettings,
      setTransientStatus,
      setActiveWorkspaceId,
      setView,
      setMobileMenuOpen,
      setQuickCaptureOpen: ui.setQuickCaptureOpen,
      setEditor: ui.setEditor,
      setCaptureConversion: ui.setCaptureConversion,
      setSampleRestoreState: ui.setSampleRestoreState,
      setSampleRestoreError: ui.setSampleRestoreError,
      requestConfirm: confirmWorkflow.requestConfirm,
      persistSettings,
      persistImportSnapshots,
      persistState,
    },
    editor: {
      state,
      activeWorkspaceId,
      editor: ui.editor,
      captureConversion: ui.captureConversion,
      persistState,
      persistWithAudit,
      persistWithAudits,
      requestEntityConfirm: confirmWorkflow.requestEntityConfirm,
      setActiveWorkspaceId,
      setCaptureConversion: ui.setCaptureConversion,
      setEditor: ui.setEditor,
      setTransientStatus,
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
      attention={attention}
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
  ) : loadState === 'failed' ? <StorageUnreadable /> : <AppLoadingState />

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
      saveFailed={saveFailed}
      onRetrySave={retrySave}
      offline={offline}
      sampleRestoreState={ui.sampleRestoreState}
      onQuickAdd={() => ui.setQuickCaptureOpen(true)}
      onOpenCommandPalette={() => commandPalette.setOpen(true)}
      content={content}
      attention={attention}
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
        editorActions={actions.editorActions}
      />
    </AppShell>
  )
}

export default App
