import { useState } from 'react'
import { Search } from 'lucide-react'
import type { Workspace } from '../../types'
import type { EntityCollection, LocalFirstData } from '../../types/dataContracts'
import { listArchivedItems, type ArchivedItemSummary } from '../../lib/product'
import { formatDateLabel } from '../../lib/browserFiles'
import { PageHeader } from '../../components/panels/PageHeader'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { SelectInput } from '../../components/forms/FormControls'

export function ArchiveCenterView({ workspace, data, onRestore }: { workspace: Workspace; data: LocalFirstData; onRestore: (collection: EntityCollection, item: ArchivedItemSummary) => void }) {
  const [typeFilter, setTypeFilter] = useState<ArchivedItemSummary['type'] | 'All'>('All')
  const [query, setQuery] = useState('')
  const items = listArchivedItems(data, workspace.id, typeFilter === 'All' ? undefined : typeFilter, query)
  const types = ['All', 'Asset', 'User', 'Service', 'Procedure', 'Command Snippet', 'Known Issue', 'Site', 'Location', 'Network', 'Vendor', 'License', 'Contract', 'Attachment', 'Capture Note'] as const
  return (
    <section>
      <PageHeader title="Archived Items" description={`Restore hidden local records for ${workspace.name}. Permanent delete is intentionally not exposed here.`} />
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <Search size={18} className="text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="w-full bg-transparent text-sm outline-none" placeholder="Search archived items..." aria-label={`Search archived items in ${workspace.name}`} />
          </div>
          <SelectInput label="Object type" value={typeFilter} onChange={(value) => setTypeFilter(value as ArchivedItemSummary['type'] | 'All')} options={types.map((item) => [item, item] as [string, string])} />
        </div>
        <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">Scope: {workspace.name} only. Restore returns items to normal module lists.</div>
      </div>
      <div className="mt-5 grid gap-3 xl:grid-cols-2">
        {items.map((item) => {
          const collection = collectionForArchivedType(item.type)
          return (
            <article key={`${item.type}-${item.id}`} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-950">{item.title}</div>
                  <p className="mt-1 text-sm text-slate-600">{item.context}</p>
                  <div className="mt-2 text-xs text-slate-500">Archived at {formatDateLabel(item.archivedAt, 'Unknown')}</div>
                </div>
                <Badge tone="amber">{item.type}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {collection
                  ? <button className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" onClick={() => onRestore(collection, item)}>Restore item</button>
                  : <Badge>Restore unavailable</Badge>}
              </div>
            </article>
          )
        })}
        {!items.length && <EmptyState text="No archived items match this filter. Archive an object from a module to see it here." />}
      </div>
    </section>
  )
}

function collectionForArchivedType(type: ArchivedItemSummary['type']): EntityCollection | null {
  const map: Partial<Record<ArchivedItemSummary['type'], EntityCollection>> = {
    Asset: 'assets',
    User: 'users',
    Service: 'services',
    Procedure: 'procedures',
    'Command Snippet': 'commandSnippets',
    'Known Issue': 'knownIssues',
    Site: 'sites',
    Location: 'locations',
    Network: 'networkObjects',
    Rack: 'racks',
    Vendor: 'vendors',
    License: 'licenses',
    Contract: 'contracts',
    Attachment: 'attachments',
    'Capture Note': 'captureNotes',
  }
  return map[type] ?? null
}
