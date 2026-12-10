import { Archive, Copy, Download } from 'lucide-react'
import type { Template, Workspace } from '../../types'
import type { DocumentOptions } from '../../lib/workspaceTypes'
import { FormField } from '../../components/forms/FormControls'

type DocumentScopeOption = { id: string; displayName?: string; name?: string; title?: string }

export function DocumentGeneratorSettingsPanel({
  workspace,
  normalizedOptions,
  effectiveOptions,
  scopeOptions,
  markdownTemplates,
  markdownTemplateId,
  copyStatus,
  onOptionsChange,
  onMarkdownTemplateChange,
  onCopyMarkdown,
  onDownloadMarkdown,
  onSaveDocument,
}: {
  workspace: Workspace
  normalizedOptions: DocumentOptions
  effectiveOptions: DocumentOptions
  scopeOptions: DocumentScopeOption[]
  markdownTemplates: Template[]
  markdownTemplateId: string
  copyStatus: string
  onOptionsChange: (options: DocumentOptions) => void
  onMarkdownTemplateChange: (templateId: string) => void
  onCopyMarkdown: () => void
  onDownloadMarkdown: () => void
  onSaveDocument: () => void
}) {
  const selectedScopeId = effectiveOptions.scopeId ?? ''

  return (
    <aside className="self-start rounded-lg border border-slate-200 bg-white p-5 shadow-sm xl:sticky xl:top-4">
      <FormField label="Workspace"><div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">{workspace.name}</div></FormField>
      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">
        <div><strong>Scope: {workspace.name} only.</strong></div>
        <div>Included: current workspace data only.</div>
        <div>Excluded: all other workspaces.</div>
      </div>
      <FormField label="Scope">
        <select className="input" value={normalizedOptions.scope} onChange={(event) => onOptionsChange({ ...normalizedOptions, scope: event.target.value as DocumentOptions['scope'], scopeId: undefined })}>
          {['full workspace', 'site', 'location', 'user', 'asset', 'service', 'procedure', 'known issue', 'vendor', 'license', 'contract', 'network'].map((item) => <option key={item}>{item}</option>)}
        </select>
      </FormField>
      {normalizedOptions.scope !== 'full workspace' && (
        <FormField label="Object">
          <select className="input" value={selectedScopeId} onChange={(event) => onOptionsChange({ ...normalizedOptions, scopeId: event.target.value })}>
            {scopeOptions.map((item) => <option key={item.id} value={item.id}>{item.displayName ?? item.name ?? item.title}</option>)}
          </select>
        </FormField>
      )}
      <FormField label="Document type">
        <select className="input" value={normalizedOptions.documentType} onChange={(event) => onOptionsChange({ ...normalizedOptions, documentType: event.target.value as DocumentOptions['documentType'] })}>
          {['user fiche', 'asset fiche', 'service description', 'procedure document', 'known issues report', 'missing information report', 'site handover', 'location overview', 'vendor summary', 'license summary', 'contract summary', 'renewal report', 'support contact report', 'workspace vendor/license overview', 'network overview', 'vlan/subnet overview', 'switch port summary', 'wifi/ap overview', 'firewall/internet summary', 'network missing information report', 'workspace handover'].map((item) => <option key={item}>{item}</option>)}
        </select>
      </FormField>
      <FormField label="Markdown template">
        <select data-testid="markdown-template-select" className="input" value={markdownTemplateId} onChange={(event) => onMarkdownTemplateChange(event.target.value)}>
          <option value="">Default generator</option>
          {markdownTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
      </FormField>
      <FormField label="Detail level">
        <select className="input" value={normalizedOptions.detailLevel} onChange={(event) => onOptionsChange({ ...normalizedOptions, detailLevel: event.target.value as DocumentOptions['detailLevel'] })}>
          {['compact', 'standard', 'extended'].map((item) => <option key={item}>{item}</option>)}
        </select>
      </FormField>
      <div className="mt-4 space-y-2">
        {[
          ['Relations', 'includeRelations'],
          ['Known issues', 'includeKnownIssues'],
          ['Procedures', 'includeProcedures'],
          ['Missing info', 'includeMissingInfo'],
          ['Support notes', 'includeSupportNotes'],
          ['Network summary', 'includeNetworkSummary'],
        ].map(([label, key]) => (
          <label key={key} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm hover:bg-slate-50">
            {label}
            <input type="checkbox" checked={Boolean(normalizedOptions[key as keyof DocumentOptions])} onChange={(event) => onOptionsChange({ ...normalizedOptions, [key]: event.target.checked })} />
          </label>
        ))}
      </div>
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preview metadata</div>
        <dl className="mt-2 space-y-1 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Workspace</dt><dd className="font-medium">{workspace.name}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Scope</dt><dd className="font-mono text-xs">{effectiveOptions.scope}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Type</dt><dd className="text-right font-medium">{effectiveOptions.documentType}</dd></div>
        </dl>
      </div>
      <div className="mt-5 grid gap-2">
        <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm hover:bg-slate-50" onClick={onCopyMarkdown}><Copy size={15} /> Copy Markdown</button>
        <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium shadow-sm hover:bg-slate-50" onClick={onDownloadMarkdown}><Download size={15} /> Download .md</button>
        <button data-testid="save-generated-document" className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-600" onClick={onSaveDocument}><Archive size={15} /> Save to Documentation Center</button>
      </div>
      {copyStatus && <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{copyStatus}</div>}
    </aside>
  )
}
