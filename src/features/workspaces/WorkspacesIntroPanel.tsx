import { InfoTile } from '../../components/panels/FeatureCard'
import { Badge } from '../../components/panels/StatusBadge'

export function WorkspacesIntroPanel() {
  return (
    <div className="mb-5 grid gap-4 xl:grid-cols-[1fr_420px]">
      <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-950">Separated customer context, usable support documentation</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Every workspace is an isolated customer, internal or lab environment. Search, relations, generated documents and pack previews use only the active workspace so support teams can move quickly without mixing client context.
            </p>
          </div>
          <Badge tone="green">No secrets stored</Badge>
        </div>
        <div className="mt-4 hidden gap-3 md:grid md:grid-cols-3">
          <InfoTile title="Workspace isolation" text="Customer data stays scoped to the selected environment." />
          <InfoTile title="Context over tickets" text="Assets, users, services, procedures and issues become reusable support context." />
          <InfoTile title="Documentation output" text="Generate asset fiches, handovers and packs from structured local documentation." />
        </div>
      </article>
    </div>
  )
}
