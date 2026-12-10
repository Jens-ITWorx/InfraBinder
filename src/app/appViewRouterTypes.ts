import type { EntityCollection, LocalFirstData } from '../types/dataContracts'
import type { AppSettings } from '../lib/settings'
import type { ReviewableEntity } from '../lib/lifecycle'
import type {
  AttachmentHandlers,
  LifecycleHandlers,
} from '../types/viewContracts'
import type { buildCaptureActions } from '../features/capture/captureActions'
import type { buildDocumentActions } from '../features/documents/documentActions'
import type { buildEditorActions } from '../features/editor/editorActions'
import type { buildSystemActions } from './systemActions'
import type { buildTemplateActions } from '../features/templates/templateActions'
import type { buildWorkspaceActions } from '../features/workspace/workspaceActions'
import type { buildProcedureRunActions } from '../features/procedures/procedureRunActions'
import type { buildCommandSnippetActions } from '../features/procedures/commandSnippetActions'
import type { ScopedWorkspaceData, ViewId } from '../types/appContracts'
import type { ObjectFocus } from '../lib/objectFocus'
import type { Workspace } from '../types'

export type LifecycleFactory = <T extends ReviewableEntity>(collection: EntityCollection, entityType: string) => LifecycleHandlers<T>
export type CaptureActions = ReturnType<typeof buildCaptureActions>
export type DocumentActions = ReturnType<typeof buildDocumentActions>
export type EditorActions = ReturnType<typeof buildEditorActions>
export type SystemActions = ReturnType<typeof buildSystemActions>
export type TemplateActions = ReturnType<typeof buildTemplateActions>
export type WorkspaceActions = ReturnType<typeof buildWorkspaceActions>
export type ProcedureRunActions = ReturnType<typeof buildProcedureRunActions>
export type CommandSnippetActions = ReturnType<typeof buildCommandSnippetActions>

export type AppViewRouterProps = {
  view: ViewId
  setView: (view: ViewId) => void
  data: LocalFirstData
  state: LocalFirstData
  activeWorkspace: Workspace
  scoped: ScopedWorkspaceData
  appSettings: AppSettings
  attachmentHandlers: AttachmentHandlers
  lifecycleHandlers: LifecycleFactory
  openWorkspace: (workspaceId: string, nextView?: ViewId) => void
  editorActions: EditorActions
  captureActions: CaptureActions
  workspaceActions: WorkspaceActions
  systemActions: SystemActions
  templateActions: TemplateActions
  documentActions: DocumentActions
  procedureRunActions: ProcedureRunActions
  commandSnippetActions: CommandSnippetActions
  activeSavedViewId?: string | null
  onSavedViewApplied?: () => void
  objectFocus?: ObjectFocus | null
  onOpenObjectFocus: (focus: ObjectFocus, view?: ViewId) => void
}
