import type { Workspace } from '../../types'
import { buildPatchPanelMapping } from '../../lib/networkReports'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'

export function PatchPanelMappingPanel({
  workspace,
  panels,
  rows,
  missingCount,
}: {
  workspace: Workspace
  panels: ReturnType<typeof buildPatchPanelMapping>['panels']
  rows: ReturnType<typeof buildPatchPanelMapping>['rows']
  missingCount: number
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Patch Panel Mapping</h3>
          <p className="text-xs text-slate-500">Physical path for {workspace.name}: switch port, patch panel port, wall/location and linked asset.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{panels.length} panels</Badge>
          <Badge tone={missingCount ? 'amber' : 'green'}>{missingCount} missing labels/links</Badge>
        </div>
      </div>
      {rows.length ? (
        <>
          <div role="region" aria-label="Patch panel paths" tabIndex={0} className="network-table-scroll hidden overflow-auto md:block">
            <table className="network-matrix min-w-full divide-y divide-slate-200 text-sm">
              <caption className="sr-only">Patch panel paths in {workspace.name}</caption>
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Patch panel</th>
                  <th scope="col" className="px-4 py-3">Patch port</th>
                  <th scope="col" className="px-4 py-3">Switch</th>
                  <th scope="col" className="px-4 py-3">Switch port</th>
                  <th scope="col" className="px-4 py-3">Location</th>
                  <th scope="col" className="px-4 py-3">Asset</th>
                  <th scope="col" className="px-4 py-3">Review</th>
                  <th scope="col" className="px-4 py-3">Missing info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.patchPortId} className="align-top">
                    <td className="px-4 py-3 font-medium text-slate-900">{row.patchPanelName}</td>
                    <td className="px-4 py-3"><code className="network-port-label">{row.patchPortLabel}</code></td>
                    <td className="px-4 py-3">{row.switchName}</td>
                    <td className="px-4 py-3">{row.switchPortLabel}</td>
                    <td className="px-4 py-3">{row.locationNames.join(', ') || 'None linked'}</td>
                    <td className="px-4 py-3">{row.assetNames.join(', ') || 'None linked'}</td>
                    <td className="px-4 py-3">{row.reviewStatus}</td>
                    <td className="px-4 py-3">{row.missingInfo.join(', ') || 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 p-4 md:hidden">
            {rows.map((row) => (
              <div key={row.patchPortId} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{row.patchPanelName}</p>
                    <p className="text-xs text-slate-500">{row.patchPortLabel} to {row.switchName} {row.switchPortLabel}</p>
                  </div>
                  <Badge tone={row.missingInfo.length ? 'amber' : 'blue'}>{row.status}</Badge>
                </div>
                <dl className="grid gap-1 text-xs text-slate-600">
                  <div><dt className="inline font-medium text-slate-800">Location: </dt><dd className="inline">{row.locationNames.join(', ') || 'None linked'}</dd></div>
                  <div><dt className="inline font-medium text-slate-800">Asset: </dt><dd className="inline">{row.assetNames.join(', ') || 'None linked'}</dd></div>
                  <div><dt className="inline font-medium text-slate-800">Review: </dt><dd className="inline">{row.reviewStatus}</dd></div>
                  {row.missingInfo.length ? <div><dt className="inline font-medium text-amber-800">Missing: </dt><dd className="inline text-amber-800">{row.missingInfo.join(', ')}</dd></div> : null}
                </dl>
              </div>
            ))}
          </div>
        </>
      ) : <div className="p-4"><EmptyState text="No patch panel ports documented yet. Add patch ports to map switch ports to wall outlets, locations and assets." /></div>}
    </div>
  )
}
