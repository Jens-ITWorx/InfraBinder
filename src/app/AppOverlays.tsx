import { QuickCaptureModal } from '../features/capture/QuickCaptureModal'
import type { buildCaptureActions } from '../features/capture/captureActions'
import { EntityEditorModal } from '../features/editor/EntityEditorModal'
import type { buildEditorActions } from '../features/editor/editorActions'
import type { EditorSaveHandlers } from '../features/editor/editorModalTypes'
import type { buildSystemActions } from './systemActions'
import {
  ConfirmDialog,
  SampleRestoreDialog,
  type ConfirmDialogState,
  type SampleRestoreState,
} from '../components/dialogs/AppDialogs'
import type { LocalFirstData } from '../types/dataContracts'
import type { EditorState } from '../types/editorContracts'
import type { ScopedWorkspaceData, ViewId } from '../types/appContracts'
import type { Workspace } from '../types'

type CaptureActions = ReturnType<typeof buildCaptureActions>
type EditorActions = ReturnType<typeof buildEditorActions>
type SystemActions = ReturnType<typeof buildSystemActions>

type AppOverlaysProps = {
  activeWorkspace: Workspace
  state: LocalFirstData
  scoped: ScopedWorkspaceData
  quickCaptureOpen: boolean
  setQuickCaptureOpen: (open: boolean) => void
  setView: (view: ViewId) => void
  captureActions: CaptureActions
  sampleRestoreState: SampleRestoreState
  sampleRestoreError: string
  systemActions: SystemActions
  confirmDialog: ConfirmDialogState | null
  onCancelConfirm: () => void
  onApplyConfirm: () => void
  editor: EditorState | null
  setEditor: (editor: EditorState | null) => void
  editorActions: EditorActions
}

export function AppOverlays({
  activeWorkspace,
  state,
  scoped,
  quickCaptureOpen,
  setQuickCaptureOpen,
  setView,
  captureActions,
  sampleRestoreState,
  sampleRestoreError,
  systemActions,
  confirmDialog,
  onCancelConfirm,
  onApplyConfirm,
  editor,
  setEditor,
  editorActions,
}: AppOverlaysProps) {
  const editorSaveHandlers = {
    onSaveWorkspace: editorActions.saveWorkspaceForm,
    onSaveSite: editorActions.saveSiteForm,
    onSaveLocation: editorActions.saveLocationForm,
    onSaveAsset: editorActions.saveAssetForm,
    onSaveUser: editorActions.saveUserForm,
    onSaveService: editorActions.saveServiceForm,
    onSaveProcedure: editorActions.saveProcedureForm,
    onSaveKnownIssue: editorActions.saveKnownIssueForm,
    onSaveVendor: editorActions.saveVendorForm,
    onSaveLicense: editorActions.saveLicenseForm,
    onSaveContract: editorActions.saveContractForm,
    onSaveNetworkObject: editorActions.saveNetworkObjectForm,
    onSaveIpAddressRecord: editorActions.saveIpAddressRecordForm,
    onSaveRack: editorActions.saveRackForm,
    onSaveRackUnit: editorActions.saveRackUnitForm,
  } satisfies EditorSaveHandlers

  return (
    <>
      {quickCaptureOpen && (
        <QuickCaptureModal
          workspace={activeWorkspace}
          data={state}
          onClose={() => setQuickCaptureOpen(false)}
          onSave={(note) => {
            captureActions.addCaptureNote(note)
            setQuickCaptureOpen(false)
            setView('capture-inbox')
          }}
        />
      )}

      {(sampleRestoreState === 'confirm' || sampleRestoreState === 'restoring' || sampleRestoreState === 'error') && (
        <SampleRestoreDialog
          state={sampleRestoreState}
          error={sampleRestoreError}
          onCancel={systemActions.cancelSampleRestore}
          onConfirm={systemActions.confirmSampleRestore}
        />
      )}

      {confirmDialog && (
        <ConfirmDialog config={confirmDialog} onCancel={onCancelConfirm} onConfirm={onApplyConfirm} />
      )}

      {editor && (
        <EntityEditorModal
          editor={editor}
          workspace={activeWorkspace}
          data={state}
          scoped={scoped}
          onClose={() => setEditor(null)}
          {...editorSaveHandlers}
        />
      )}
    </>
  )
}
