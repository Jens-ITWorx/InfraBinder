import type { Template, Workspace } from '../../types'
import { EmptyState } from '../../components/panels/EmptyState'
import { TemplateCard } from './TemplateCard'

export function TemplateLibraryGrid({
  templates,
  workspace,
  onPreview,
  onDuplicate,
  onArchive,
  onUseTemplate,
  onOpenTemplate,
  onCreateWorkspaceFromStarter,
}: {
  templates: Template[]
  workspace: Workspace
  onPreview: (template: Template) => void
  onDuplicate: (template: Template) => void
  onArchive: (template: Template) => void
  onUseTemplate: (template: Template) => void
  onOpenTemplate: (template: Template) => void
  onCreateWorkspaceFromStarter: (template: Template) => void
}) {
  if (!templates.length) {
    return <EmptyState text="No templates found. Try another template type or search term. Custom templates stay global until they are applied to a workspace." />
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {templates.map((template) => (
        <TemplateCard
          key={template.id}
          template={template}
          workspace={workspace}
          onPreview={onPreview}
          onDuplicate={onDuplicate}
          onArchive={onArchive}
          onUseTemplate={onUseTemplate}
          onOpenTemplate={onOpenTemplate}
          onCreateWorkspaceFromStarter={onCreateWorkspaceFromStarter}
        />
      ))}
    </div>
  )
}
