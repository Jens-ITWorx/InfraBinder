import { Download } from 'lucide-react'
import type { Workspace } from '../../types'
import { buildSwitchPortMatrix } from '../../lib/networkReports'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'

type SwitchPortRow = ReturnType<typeof buildSwitchPortMatrix>['rows'][number]

function patchPath(row: SwitchPortRow) {
  return row.patchPanelName ? `${row.patchPanelName} / ${row.patchPortLabel}` : 'Not documented'
}

export function SwitchPortMatrixPanel({
  workspace,
  rows,
  missingCount,
  onDownloadCsv,
}: {
  workspace: Workspace
  rows: SwitchPortRow[]
  missingCount: number
  onDownloadCsv: () => void
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Switch Port Matrix</h3>
          <p className="text-xs text-slate-500">Port map for {workspace.name}: switch, VLAN, patch/location, asset, review and missing-info context.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={missingCount ? 'amber' : 'green'}>{missingCount} missing labels/relations</Badge>
          <button type="button" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadCsv}>
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>
      {rows.length ? (
        <>
          <div role="region" aria-label="Switch ports" tabIndex={0} className="network-table-scroll hidden overflow-auto md:block">
            <table className="network-matrix min-w-full divide-y divide-slate-200 text-sm">
              <caption className="sr-only">Switch ports in {workspace.name}</caption>
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Switch</th>
                  <th scope="col" className="px-4 py-3">Port</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">VLAN</th>
                  <th scope="col" className="px-4 py-3">Patch panel</th>
                  <th scope="col" className="px-4 py-3">Location</th>
                  <th scope="col" className="px-4 py-3">Asset</th>
                  <th scope="col" className="px-4 py-3">Review</th>
                  <th scope="col" className="px-4 py-3">Missing info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.portId} className="align-top">
                    <td className="px-4 py-3 font-medium text-slate-900">{row.switchName}</td>
                    <td className="px-4 py-3"><code className="network-port-label">{row.portLabel}</code></td>
                    <td className="px-4 py-3"><Badge tone="slate">{row.status}</Badge></td>
                    <td className="px-4 py-3">{row.vlanId ?? 'Not documented'}</td>
                    <td className="px-4 py-3">{patchPath(row)}</td>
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
              <div key={row.portId} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{row.switchName}</p>
                    <p className="text-xs text-slate-500">Port {row.portLabel} - VLAN {row.vlanId ?? 'n/a'}</p>
                  </div>
                  <Badge tone={row.missingInfo.length ? 'amber' : 'blue'}>{row.status}</Badge>
                </div>
                <dl className="grid gap-1 text-xs text-slate-600">
                  <div><dt className="inline font-medium text-slate-800">Location: </dt><dd className="inline">{row.locationNames.join(', ') || 'None linked'}</dd></div>
                  <div><dt className="inline font-medium text-slate-800">Asset: </dt><dd className="inline">{row.assetNames.join(', ') || 'None linked'}</dd></div>
                  <div><dt className="inline font-medium text-slate-800">Patch: </dt><dd className="inline">{patchPath(row)}</dd></div>
                  <div><dt className="inline font-medium text-slate-800">Review: </dt><dd className="inline">{row.reviewStatus}</dd></div>
                  {row.missingInfo.length ? <div><dt className="inline font-medium text-amber-800">Missing: </dt><dd className="inline text-amber-800">{row.missingInfo.join(', ')}</dd></div> : null}
                </dl>
              </div>
            ))}
          </div>
        </>
      ) : <div className="p-4"><EmptyState text="No switch ports documented yet. Add switch ports to build a support-ready port matrix." /></div>}
    </div>
  )
}
