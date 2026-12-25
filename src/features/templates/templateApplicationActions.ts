import type { Template } from '../../types'
import {
  applyTemplateToWorkspace,
  createWorkspaceFromStarterTemplate,
  describeTemplateResult,
  previewTemplateApplication,
} from '../../lib/templates'
import type { TemplateActionOptions } from './templateActionTypes'

export function buildTemplateApplicationActions({
  state,
  activeWorkspace,
  persistState,
  requestConfirm,
  setActiveWorkspaceId,
  setView,
  setTransientStatus,
}: TemplateActionOptions) {
  const useTemplateInWorkspace = (template: Template) => {
    const preview = previewTemplateApplication(template)
    requestConfirm({
      title: `Use ${template.name}?`,
      message: `Scope: ${activeWorkspace.name} only. ${template.templateType === 'review_policy' ? `${preview.join(', ')}. Existing intervals of these record types are replaced.` : `This will create: ${preview.join(', ')}. Existing objects with the same name are skipped with a warning.`}`,
      confirmLabel: 'Use in current workspace',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Template use cancelled',
      onConfirm: () => {
        const result = applyTemplateToWorkspace(state, template.id, activeWorkspace.id)
        const status = describeTemplateResult(result, activeWorkspace.name)
        if (result.data === state) setTransientStatus(status, 2600)
        else persistState(result.data, status)
      },
    })
  }

  const createWorkspaceFromTemplateAction = (template: Template, workspaceName: string) => {
    const result = createWorkspaceFromStarterTemplate(state, template.id, workspaceName)
    persistState(result.data, `Workspace ${result.workspace.name} created from template`)
    setActiveWorkspaceId(result.workspace.id)
    setView('dashboard')
  }

  return {
    useTemplateInWorkspace,
    createWorkspaceFromTemplateAction,
  }
}
