import type { Template, Workspace } from '../../types'
import type { DocumentationPackType } from '../../lib/documentationPackTypes'
import { FormField } from '../../components/forms/FormControls'
import { MiniMetric } from './DocumentPrimitives'
import { packBuilderTypes } from './usePackBuilderWorkflow'

type PackBuilderItem = { id: string; name: string }
type PackBuilderStats = { files: number; sites: number; assets: number; services: number; debt: number; attachments: number }

export function PackBuilderSettingsPanel({
  workspace,
  packType,
  templateId,
  packTemplates,
  selectedTemplate,
  templateWarnings,
  selectedPackTypeDescription,
  workspaceSites,
  effectiveSiteId,
  workspaceServices,
  effectiveServiceId,
  scopeLabel,
  workspaceStats,
  otherWorkspaceCount,
  onPackTypeChange,
  onTemplateChange,
  onSiteChange,
  onServiceChange,
}: {
  workspace: Workspace
  packType: DocumentationPackType
  templateId: string
  packTemplates: Template[]
  selectedTemplate?: Template
  templateWarnings: string[]
  selectedPackTypeDescription: string
  workspaceSites: PackBuilderItem[]
  effectiveSiteId?: string
  workspaceServices: PackBuilderItem[]
  effectiveServiceId?: string
  scopeLabel: string
  workspaceStats: PackBuilderStats
  otherWorkspaceCount: number
  onPackTypeChange: (packType: DocumentationPackType) => void
  onTemplateChange: (templateId: string) => void
  onSiteChange: (siteId: string) => void
  onServiceChange: (serviceId: string) => void
}) {
  return (
    <aside className="min-w-0 self-start rounded-lg border border-slate-200 bg-white p-5 shadow-sm xl:sticky xl:top-4">
      <FormField label="Workspace"><div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">{workspace.name}</div></FormField>
      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">
        <div><strong>Scope: {workspace.name} only.</strong></div>
        <div>Included: current workspace data only.</div>
        <div>Excluded: all other workspaces.</div>
        <div className="mt-2 text-xs font-medium">Exports may contain customer/workspace documentation data. Sample data does not include secrets.</div>
      </div>
      <FormField label="Pack type">
        <select data-testid="pack-type-select" className="input" value={packType} onChange={(event) => onPackTypeChange(event.target.value as DocumentationPackType)}>
          {packBuilderTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
      </FormField>
      <FormField label="Documentation pack template">
        <select data-testid="pack-template-select" className="input" value={templateId} onChange={(event) => onTemplateChange(event.target.value)}>
          <option value="">No template selected</option>
          {packTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
      </FormField>
      <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
        <div className="font-medium text-slate-950">Active template</div>
        <div>{selectedTemplate ? `${selectedTemplate.name} - v${selectedTemplate.version}` : 'No pack template selected'}</div>
        {templateWarnings.map((warning) => <div key={warning} className="mt-1 text-xs text-amber-700">{warning}</div>)}
      </div>
      <p className="mb-4 text-sm leading-6 text-slate-600">{selectedPackTypeDescription}</p>
      {packType === 'site-handover' && (
        <FormField label="Site scope">
          <select data-testid="site-scope-select" className="input" value={effectiveSiteId ?? ''} onChange={(event) => onSiteChange(event.target.value)} disabled={!workspaceSites.length}>
            {workspaceSites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
          </select>
        </FormField>
      )}
      {packType === 'service-runbook' && (
        <FormField label="Service scope">
          <select data-testid="service-scope-select" className="input" value={effectiveServiceId ?? ''} onChange={(event) => onServiceChange(event.target.value)} disabled={!workspaceServices.length}>
            {workspaceServices.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
          </select>
        </FormField>
      )}
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Export scope</div>
        <div className="mt-2 text-sm font-medium text-slate-900">{scopeLabel}</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <MiniMetric label="Files" value={workspaceStats.files} />
          <MiniMetric label="Other workspaces" value={otherWorkspaceCount} />
        </div>
      </div>
    </aside>
  )
}
