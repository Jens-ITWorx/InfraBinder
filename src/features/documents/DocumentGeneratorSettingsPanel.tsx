import { Archive, Copy, Download } from 'lucide-react'
import type { Template, Workspace } from '../../types'
import type { DocumentOptions } from '../../lib/workspaceTypes'
import { documentTypeRules, type DocumentScope, type DocumentSection, type DocumentType } from '../../lib/documentScopes'
import { FormField } from '../../components/forms/FormControls'

const sectionLabels: Record<DocumentSection, string> = {
  includeRelations: 'Relations',
  includeKnownIssues: 'Known issues',
  includeProcedures: 'Procedures',
  includeMissingInfo: 'Missing info',
  includeSupportNotes: 'Support notes',
  includeNetworkSummary: 'Network summary',
}

export function DocumentGeneratorSettingsPanel({
  workspace,
  options,
  scopes,
  records,
  markdownTemplates,
  markdownTemplateId,
  problem,
  copyStatus,
  onChange,
  onMarkdownTemplateChange,
  onCopyMarkdown,
  onDownloadMarkdown,
  onSaveDocument,
}: {
  workspace: Workspace
  options: DocumentOptions
  /** The scopes that fit the chosen document type. */
  scopes: DocumentScope[]
  records: Array<{ id: string; name: string }>
  markdownTemplates: Template[]
  markdownTemplateId: string
  problem: string
  copyStatus: string
  onChange: (change: Partial<DocumentOptions>) => void
  onMarkdownTemplateChange: (templateId: string) => void
  onCopyMarkdown: () => void
  onDownloadMarkdown: () => void
  onSaveDocument: () => void
}) {
  // A Markdown template has its own layout, so the detail level and sections would do nothing.
  const sections = markdownTemplateId ? [] : documentTypeRules[options.documentType].sections

  return (
    <aside className="self-start rounded-lg border border-slate-200 bg-white p-5 shadow-sm xl:sticky xl:top-4">
      <FormField label="Workspace"><div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">{workspace.name}</div></FormField>
      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">
        <div><strong>Scope: {workspace.name} only.</strong></div>
        <div>Included: current workspace data only.</div>
        <div>Excluded: all other workspaces.</div>
      </div>
      <FormField label="Document type">
        <select className="input" value={options.documentType} onChange={(event) => onChange({ documentType: event.target.value as DocumentType })}>
          {Object.keys(documentTypeRules).map((item) => <option key={item}>{item}</option>)}
        </select>
      </FormField>
      <FormField label="Scope">
        <select className="input" value={options.scope} onChange={(event) => onChange({ scope: event.target.value as DocumentScope, scopeId: undefined })}>
          {scopes.map((item) => <option key={item}>{item}</option>)}
        </select>
      </FormField>
      {options.scope !== 'full workspace' && (
        <FormField label="Object">
          <select className="input" value={options.scopeId ?? ''} onChange={(event) => onChange({ scopeId: event.target.value })}>
            {records.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </FormField>
      )}
      <FormField label="Markdown template">
        <select data-testid="markdown-template-select" className="input" value={markdownTemplateId} onChange={(event) => onMarkdownTemplateChange(event.target.value)}>
          <option value="">Default generator</option>
          {markdownTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
      </FormField>
      {!markdownTemplateId && (
        <FormField label="Detail level">
          <select className="input" value={options.detailLevel} onChange={(event) => onChange({ detailLevel: event.target.value as DocumentOptions['detailLevel'] })}>
            {['compact', 'standard', 'extended'].map((item) => <option key={item}>{item}</option>)}
          </select>
        </FormField>
      )}
      <div className="mt-4 space-y-2">
        {sections.map((section) => (
          <label key={section} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm hover:bg-slate-50">
            {sectionLabels[section]}
            <input type="checkbox" checked={options[section]} onChange={(event) => onChange({ [section]: event.target.checked })} />
          </label>
        ))}
      </div>
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preview metadata</div>
        <dl className="mt-2 space-y-1 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Workspace</dt><dd className="font-medium">{workspace.name}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Scope</dt><dd className="font-mono text-xs">{options.scope}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Type</dt><dd className="text-right font-medium">{options.documentType}</dd></div>
        </dl>
      </div>
      <div className="mt-5 grid gap-2">
        <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm hover:bg-slate-50" disabled={Boolean(problem)} onClick={onCopyMarkdown}><Copy size={15} /> Copy Markdown</button>
        <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm hover:bg-slate-50" disabled={Boolean(problem)} onClick={onDownloadMarkdown}><Download size={15} /> Download .md</button>
        <button data-testid="save-generated-document" className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-600" disabled={Boolean(problem)} onClick={onSaveDocument}><Archive size={15} /> Save to Documentation Center</button>
      </div>
      {problem && <div role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">{problem}</div>}
      {copyStatus && <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{copyStatus}</div>}
    </aside>
  )
}
