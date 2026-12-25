import type { Template, Workspace } from '../../types'
import { Badge } from '../../components/panels/StatusBadge'
import { previewTemplateApplication } from '../../lib/templates'

export function TemplateCard({
  template,
  workspace,
  onPreview,
  onDuplicate,
  onArchive,
  onUseTemplate,
  onOpenTemplate,
  onCreateWorkspaceFromStarter,
}: {
  template: Template
  workspace: Workspace
  onPreview: (template: Template) => void
  onDuplicate: (template: Template) => void
  onArchive: (template: Template) => void
  onUseTemplate: (template: Template) => void
  onOpenTemplate: (template: Template) => void
  onCreateWorkspaceFromStarter: (template: Template) => void
}) {
  const tool = template.templateType === 'documentation_pack' ? 'Pack Builder' : template.templateType === 'markdown_document' ? 'Document Generator' : ''
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-950">{template.name}</h2>
            <Badge tone={template.isBuiltIn ? 'green' : 'blue'}>{template.isBuiltIn ? 'Built-in' : 'Custom'}</Badge>
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-600">{template.description}</p>
        </div>
        <Badge tone="green">Global template - No customer data</Badge>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{template.category}</span>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">v{template.version}</span>
        {template.tags.slice(0, 4).map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{tag}</span>)}
      </div>
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
        <div className="font-medium text-slate-950">What it does</div>
        <ul className="mt-2 space-y-1">
          {previewTemplateApplication(template).map((line) => <li key={line}>- {line}</li>)}
        </ul>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {template.templateType === 'workspace_starter' ? (
          <button data-testid="create-workspace-from-starter" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" onClick={() => onCreateWorkspaceFromStarter(template)}>Create workspace from template</button>
        ) : (
          <button data-testid="use-template-current-workspace" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" onClick={() => tool ? onOpenTemplate(template) : onUseTemplate(template)}>{tool ? `Open in ${tool}` : `Use in ${workspace.name}`}</button>
        )}
        <button data-testid="preview-template" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => onPreview(template)}>Preview</button>
        <button data-testid="duplicate-template" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => onDuplicate(template)}>Duplicate</button>
        {!template.isBuiltIn && <button className="rounded-lg border border-amber-200 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50" onClick={() => onArchive(template)}>Archive</button>}
      </div>
    </article>
  )
}
