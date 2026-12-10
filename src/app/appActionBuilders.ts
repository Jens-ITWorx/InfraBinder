import { buildAttachmentHandlers } from '../features/attachments/attachmentActions'
import { buildCaptureActions } from '../features/capture/captureActions'
import { buildDocumentActions } from '../features/documents/documentActions'
import { buildEditorActions } from '../features/editor/editorActions'
import { buildLifecycleHandlers } from '../features/lifecycle/lifecycleActions'
import { buildCommandSnippetActions } from '../features/procedures/commandSnippetActions'
import { buildProcedureRunActions } from '../features/procedures/procedureRunActions'
import { buildTemplateActions } from '../features/templates/templateActions'
import { buildWorkspaceActions } from '../features/workspace/workspaceActions'
import { buildSystemActions } from './systemActions'

type AppActionBuilderOptions = {
  lifecycle: Parameters<typeof buildLifecycleHandlers>[0]
  workspace: Parameters<typeof buildWorkspaceActions>[0]
  system: Parameters<typeof buildSystemActions>[0]
  editor: Parameters<typeof buildEditorActions>[0]
  capture: Parameters<typeof buildCaptureActions>[0]
  attachments: Parameters<typeof buildAttachmentHandlers>[0]
  templates: Parameters<typeof buildTemplateActions>[0]
  documents: Parameters<typeof buildDocumentActions>[0]
  procedureRuns: Parameters<typeof buildProcedureRunActions>[0]
  commandSnippets: Parameters<typeof buildCommandSnippetActions>[0]
}

export function buildAppActionHandlers(options: AppActionBuilderOptions) {
  return {
    lifecycleHandlers: buildLifecycleHandlers(options.lifecycle),
    workspaceActions: buildWorkspaceActions(options.workspace),
    systemActions: buildSystemActions(options.system),
    editorActions: buildEditorActions(options.editor),
    captureActions: buildCaptureActions(options.capture),
    attachmentHandlers: buildAttachmentHandlers(options.attachments),
    templateActions: buildTemplateActions(options.templates),
    documentActions: buildDocumentActions(options.documents),
    procedureRunActions: buildProcedureRunActions(options.procedureRuns),
    commandSnippetActions: buildCommandSnippetActions(options.commandSnippets),
  }
}

export type AppActionHandlers = ReturnType<typeof buildAppActionHandlers>
