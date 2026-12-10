import { Clipboard, Laptop, Search } from 'lucide-react'
import type { buildFieldModeSummary } from '../../lib/fieldMode'
import { LookupColumn, type FieldTarget } from './FieldModePanels'

export function FieldLookupPanel({
  query,
  summary,
  activeTarget,
  onQueryChange,
  onTargetChange,
  onCopyDocument,
  onOpenAssets,
  onOpenProcedures,
}: {
  query: string
  summary: ReturnType<typeof buildFieldModeSummary>
  activeTarget: FieldTarget | null
  onQueryChange: (query: string) => void
  onTargetChange: (target: FieldTarget) => void
  onCopyDocument: (target: FieldTarget) => void
  onOpenAssets: () => void
  onOpenProcedures: () => void
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <Search size={17} className="text-indigo-700" />
        <h2 className="text-sm font-semibold text-slate-950">Field lookup</h2>
      </div>
      <input
        data-testid="field-mode-search"
        aria-label="Search this workspace"
        className="input mt-3"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Search asset tag, IP, procedure, printer, location..."
      />
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <LookupColumn
          title="Assets"
          icon={<Laptop size={16} />}
          empty="No matching assets in this workspace."
          onOpenModule={onOpenAssets}
          items={summary.assets.map((asset) => ({
            id: asset.id,
            title: asset.name,
            meta: [asset.assetTag, asset.ipAddress, asset.status].filter(Boolean).join(' - '),
            selected: activeTarget?.item.id === asset.id,
            onSelect: () => onTargetChange({ type: 'asset', item: asset }),
            onCopy: () => onCopyDocument({ type: 'asset', item: asset }),
          }))}
        />
        <LookupColumn
          title="Procedures"
          icon={<Clipboard size={16} />}
          empty="No matching procedures in this workspace."
          onOpenModule={onOpenProcedures}
          items={summary.procedures.map((procedure) => ({
            id: procedure.id,
            title: procedure.title,
            meta: [procedure.category, procedure.reviewStatus ?? 'unknown review'].filter(Boolean).join(' - '),
            selected: activeTarget?.item.id === procedure.id,
            onSelect: () => onTargetChange({ type: 'procedure', item: procedure }),
            onCopy: () => onCopyDocument({ type: 'procedure', item: procedure }),
          }))}
        />
      </div>
    </section>
  )
}
