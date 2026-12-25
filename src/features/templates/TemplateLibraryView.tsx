import { useState } from 'react'
import type { Template, TemplateType, Workspace } from '../../types'
import {
  buildCustomTemplate,
  filterTemplates,
  validateTemplateDraft,
} from '../../lib/templates'
import { CreateTemplateDialog, ImportTemplatesDialog, TemplatePreviewDialog, WorkspaceStarterDialog, type TemplateDraft } from './TemplateDialogs'
import { TemplateLibraryGrid } from './TemplateLibraryGrid'
import { TemplateLibraryToolbar } from './TemplateLibraryToolbar'

export function TemplateLibraryView({
  workspace,
  templates,
  onSaveTemplate,
  onArchiveTemplate,
  onDuplicateTemplate,
  onUseTemplate,
  onOpenTemplate,
  onCreateWorkspaceFromTemplate,
  onImportTemplates,
}: {
  workspace: Workspace
  templates: Template[]
  onSaveTemplate: (template: Template) => void
  onArchiveTemplate: (template: Template) => void
  onDuplicateTemplate: (template: Template) => void
  onUseTemplate: (template: Template) => void
  onOpenTemplate: (template: Template) => void
  onCreateWorkspaceFromTemplate: (template: Template, workspaceName: string) => void
  onImportTemplates: (payload: unknown) => void
}) {
  const [activeType, setActiveType] = useState<TemplateType>('workspace_starter')
  const [query, setQuery] = useState('')
  const [preview, setPreview] = useState<Template | null>(null)
  const [starter, setStarter] = useState<Template | null>(null)
  const [starterName, setStarterName] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [createError, setCreateError] = useState('')
  const [showImport, setShowImport] = useState(false)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')
  const [draft, setDraft] = useState<TemplateDraft>({
    templateType: 'procedure' as TemplateType,
    name: '',
    description: '',
    category: 'Custom Procedure',
    tags: 'custom, procedure',
    body: '',
  })
  const visible = filterTemplates(templates, activeType, query)
  const builtInCount = templates.filter((template) => template.isBuiltIn && !template.archivedAt).length
  const customCount = templates.filter((template) => !template.isBuiltIn && !template.archivedAt).length

  const saveDraft = () => {
    let template: Template
    try {
      template = buildCustomTemplate(draft)
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : 'This template could not be read.')
      return
    }
    const [problem] = validateTemplateDraft(template).errors
    setCreateError(problem ?? '')
    if (problem) return
    onSaveTemplate(template)
    setShowCreate(false)
    setDraft({ templateType: 'procedure', name: '', description: '', category: 'Custom Procedure', tags: 'custom, procedure', body: '' })
    setActiveType(template.templateType)
  }
  const submitTemplateImport = () => {
    try {
      onImportTemplates(JSON.parse(importText))
      setShowImport(false)
      setImportText('')
      setImportError('')
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Template import JSON is invalid')
    }
  }

  return (
    <section>
      <TemplateLibraryToolbar
        workspace={workspace}
        activeType={activeType}
        query={query}
        builtInCount={builtInCount}
        customCount={customCount}
        onActiveTypeChange={setActiveType}
        onQueryChange={setQuery}
        onOpenImport={() => setShowImport(true)}
        onOpenCreate={() => setShowCreate(true)}
      />
      <TemplateLibraryGrid
        templates={visible}
        workspace={workspace}
        onPreview={setPreview}
        onDuplicate={onDuplicateTemplate}
        onArchive={onArchiveTemplate}
        onUseTemplate={onUseTemplate}
        onOpenTemplate={onOpenTemplate}
        onCreateWorkspaceFromStarter={(starterTemplate) => { setStarter(starterTemplate); setStarterName(`${starterTemplate.name.replace(/ Workspace| Starter/g, '')} Workspace`) }}
      />

      {showCreate && (
        <CreateTemplateDialog draft={draft} error={createError} onDraftChange={setDraft} onCancel={() => setShowCreate(false)} onSave={saveDraft} />
      )}

      {showImport && (
        <ImportTemplatesDialog importText={importText} importError={importError} onImportTextChange={setImportText} onCancel={() => setShowImport(false)} onSubmit={submitTemplateImport} />
      )}

      {preview && (
        <TemplatePreviewDialog template={preview} onClose={() => setPreview(null)} />
      )}

      {starter && (
        <WorkspaceStarterDialog
          starter={starter}
          starterName={starterName}
          onStarterNameChange={setStarterName}
          onCancel={() => setStarter(null)}
          onConfirm={() => { onCreateWorkspaceFromTemplate(starter, starterName); setStarter(null) }}
        />
      )}
    </section>
  )
}


