import { Archive, Copy, Download } from 'lucide-react'
import type { CommandSnippet } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { CommandSnippetHandlers } from '../../types/viewContracts'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { RelationGroup } from '../../components/objectDetail/ObjectDetailPrimitives'

export function CommandSnippetList({
  snippets,
  data,
  handlers,
  onEdit,
}: {
  snippets: CommandSnippet[]
  data: LocalFirstData
  handlers: CommandSnippetHandlers
  onEdit: (snippet: CommandSnippet) => void
}) {
  return (
    <div className="space-y-3">
      {!snippets.length && <EmptyState text="No command snippets documented yet. Add copy-only commands so procedures can include repeatable checks without storing credentials or running anything remotely." />}
      {snippets.map((snippet) => (
        <article key={snippet.id} className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-slate-950">{snippet.title}</h3>
                <Badge tone={snippet.riskLevel === 'high' ? 'red' : snippet.riskLevel === 'medium' ? 'amber' : 'green'}>{snippet.riskLevel} risk</Badge>
                <Badge>{snippet.platform}</Badge>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-600">{snippet.description || 'No description documented.'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => handlers.onCopyCommand(snippet)}><Copy size={14} /> Copy</button>
              <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => handlers.onExportCommandSnippet(snippet)}><Download size={14} /> Markdown</button>
              <button type="button" className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => onEdit(snippet)}>Edit</button>
              <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50" onClick={() => handlers.onArchiveCommandSnippet(snippet)}><Archive size={14} /> Archive</button>
            </div>
          </div>
          {snippet.riskLevel === 'high' && <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">High risk: review before copying into any administrative shell.</div>}
          <pre className="mt-3 max-h-44 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3 text-xs text-slate-100"><code>{snippet.command}</code></pre>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <RelationGroup title="Procedures" items={snippet.relatedProcedureIds.map((id) => data.procedures.find((procedure) => procedure.id === id)?.title ?? id)} tone="indigo" />
            <RelationGroup title="Services" items={snippet.relatedServiceIds.map((id) => data.services.find((service) => service.id === id)?.name ?? id)} tone="blue" />
          </div>
        </article>
      ))}
    </div>
  )
}
