import { Database, Plus, Search } from 'lucide-react'
import type { TemplateType, Workspace } from '../../types'
import { Badge } from '../../components/panels/StatusBadge'
import { PageHeader } from '../../components/panels/PageHeader'
import { templateTabs } from '../../lib/templates'

export function TemplateLibraryToolbar({
  workspace,
  activeType,
  query,
  builtInCount,
  customCount,
  onActiveTypeChange,
  onQueryChange,
  onOpenImport,
  onOpenCreate,
}: {
  workspace: Workspace
  activeType: TemplateType
  query: string
  builtInCount: number
  customCount: number
  onActiveTypeChange: (type: TemplateType) => void
  onQueryChange: (query: string) => void
  onOpenImport: () => void
  onOpenCreate: () => void
}) {
  return (
    <>
      <PageHeader
        title="Template Library"
        description="Reusable global templates contain no customer data. Applying one creates workspace-specific documentation objects."
        action={(
          <div className="flex flex-wrap gap-2">
            <button data-testid="import-templates-open" className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:flex-none" onClick={onOpenImport}><Database size={15} /> Import templates</button>
            <button data-testid="create-template-open" className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white sm:flex-none" onClick={onOpenCreate}><Plus size={15} /> Create template</button>
          </div>
        )}
      />
      <div className="mb-5 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <article className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Global, reusable, workspace-safe</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">Use built-in starters to bootstrap new environments, or create custom reusable procedures and services. No template stores workspaceId, secrets or customer-specific data.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="green">Built-ins: {builtInCount}</Badge>
              <Badge tone="indigo">Custom: {customCount}</Badge>
              <Badge tone="blue">Scope: Global templates</Badge>
            </div>
          </div>
          <div className="mt-4 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="-mx-1 flex min-w-0 max-w-full snap-x gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:px-0">
              {templateTabs.map((tab) => (
                <button
                  key={tab.type}
                  className={`shrink-0 snap-start whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${activeType === tab.type ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
                  onClick={() => onActiveTypeChange(tab.type)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <label className="relative block min-w-0 lg:w-80">
              <Search className="pointer-events-none absolute left-3 top-2.5 text-slate-400" size={16} />
              <input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search templates..." aria-label="Search templates" className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400" />
            </label>
          </div>
        </article>
        <article className="min-w-0 rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950 shadow-sm sm:p-5">
          <h2 className="font-semibold">Current workspace target</h2>
          <p className="mt-2 leading-6">Use actions apply to <strong>{workspace.name}</strong> only. Applied templates become normal workspace-specific objects and are included in review, search, document generation and exports.</p>
          <Badge tone="indigo">Scope: {workspace.name} only</Badge>
        </article>
      </div>
    </>
  )
}
