import type { Template } from '../../types'
import { downloadTextFile } from '../../lib/browserFiles'
import {
  duplicateTemplate,
  importTemplatesJson,
  resetBuiltInTemplates,
  validateTemplateDraft,
} from '../../lib/templates'
import { upsertById } from '../shared/entityHelpers'
import type { TemplateActionOptions } from './templateActionTypes'

export function buildTemplateLibraryActions({
  state,
  activeWorkspace,
  persistState,
  persistWithAudit,
  requestConfirm,
  setTransientStatus,
}: TemplateActionOptions) {
  const saveTemplate = (template: Template) => {
    const validation = validateTemplateDraft(template)
    if (validation.errors.length) {
      setTransientStatus(validation.errors[0], 2600)
      return
    }
    const exists = state.templates.some((item) => item.id === template.id)
    persistWithAudit({ ...state, templates: upsertById(state.templates, template) }, {
      workspaceId: activeWorkspace.id,
      entityType: 'Template',
      entityId: template.id,
      action: exists ? 'update' : 'create',
      summary: `Template ${template.name} ${exists ? 'updated' : 'created'}`,
    }, validation.warnings[0] ?? 'Template saved locally')
  }

  const archiveTemplate = (template: Template) => {
    if (template.isBuiltIn) {
      setTransientStatus('Built-in templates cannot be archived. Duplicate it first.', 2600)
      return
    }
    requestConfirm({
      title: 'Archive template?',
      message: `${template.name} will be hidden from the Template Library but custom applied workspace objects remain unchanged.`,
      confirmLabel: 'Archive template',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Template archive cancelled',
      onConfirm: () => {
        const now = new Date().toISOString()
        persistWithAudit({ ...state, templates: state.templates.map((item) => item.id === template.id ? { ...item, archivedAt: now, updatedAt: now } : item) }, {
          workspaceId: activeWorkspace.id,
          entityType: 'Template',
          entityId: template.id,
          action: 'archive',
          summary: `Template ${template.name} archived`,
        }, 'Template archived locally')
      },
    })
  }

  const duplicateTemplateAction = (template: Template) => {
    const copy = duplicateTemplate(template)
    persistWithAudit({ ...state, templates: [copy, ...state.templates] }, {
      workspaceId: activeWorkspace.id,
      entityType: 'Template',
      entityId: copy.id,
      action: 'create',
      summary: `Template ${template.name} duplicated`,
    }, 'Template duplicated locally')
  }

  const resetTemplateLibrary = () => {
    requestConfirm({
      title: 'Reset built-in templates?',
      message: 'Built-in templates will be restored to the bundled no-customer-data set. Custom templates remain available.',
      confirmLabel: 'Reset templates',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Template reset cancelled',
      onConfirm: async () => {
        const templates = await resetBuiltInTemplates(state.templates)
        persistWithAudit({ ...state, templates }, {
          workspaceId: activeWorkspace.id,
          entityType: 'Template',
          entityId: 'built-in-templates',
          action: 'reset',
          summary: 'Built-in templates reset',
        }, 'Built-in templates restored')
      },
    })
  }

  const exportTemplatesJson = () => {
    const payload = JSON.stringify({
      app: 'InfraBinder',
      exportedAt: new Date().toISOString(),
      scope: 'global-templates',
      templates: state.templates.filter((template) => !template.isBuiltIn),
      note: 'Custom templates only. Built-in templates can be reset from Settings.',
    }, null, 2)
    downloadTextFile(`infrabinder-custom-templates-${new Date().toISOString().slice(0, 10)}.json`, payload, 'application/json')
    setTransientStatus('Custom templates export downloaded', 1800)
  }

  /** Throws when nothing can be imported, so the dialog can show why and keep the pasted text. */
  const importTemplates = (payload: unknown) => {
    const result = importTemplatesJson(state, payload)
    if (!result.imported.length) {
      const skipped = result.warnings.length ? `, ${result.warnings.length} already in the library` : ''
      throw new Error(`None of these templates can be imported: ${result.rejected.length} rejected${skipped}.`)
    }
    requestConfirm({
      title: 'Import templates?',
      message: `Import ${result.imported.length} custom templates. Rejected: ${result.rejected.length}. Duplicates are skipped. Templates remain global and no-customer-data.`,
      confirmLabel: 'Import templates',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Template import cancelled',
      onConfirm: () => persistState(result.data, result.rejected.length ? `Templates imported; ${result.rejected.length} rejected` : 'Templates imported locally'),
    })
  }

  return {
    saveTemplate,
    archiveTemplate,
    duplicateTemplateAction,
    resetTemplateLibrary,
    exportTemplatesJson,
    importTemplates,
  }
}
