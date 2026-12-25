import type { Rack, RackUnit, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { getLocationName, getSiteName } from '../../lib/workspaceSelectors'
import { Badge } from '../../components/panels/StatusBadge'
import { ObjectRow } from '../../components/objectDetail/ObjectDetailPrimitives'

export function RackSelectorPanel({
  workspace,
  data,
  racks,
  rackUnits,
  selectedRackId,
  rackListOpen,
  onToggleRackList,
  onSelectRack,
}: {
  workspace: Workspace
  data: LocalFirstData
  racks: Rack[]
  rackUnits: RackUnit[]
  selectedRackId?: string
  rackListOpen: boolean
  onToggleRackList: () => void
  onSelectRack: (id: string) => void
}) {
  const rackList = (
    <div className="divide-y divide-slate-100">
      {racks.map((rack) => (
        <button key={rack.id} className={`block w-full text-left ${selectedRackId === rack.id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`} onClick={() => onSelectRack(rack.id)}>
          <ObjectRow type="Rack" title={rack.name} meta={`${rack.heightU}U - ${getSiteName(data, rack.siteId)} / ${getLocationName(data, rack.locationId)}`} badge={`${rackUnits.filter((unit) => unit.rackId === rack.id && !unit.archivedAt).length} units`} selected={rack.id === selectedRackId} />
        </button>
      ))}
    </div>
  )

  return (
    <>
      <div className="rounded-lg border border-slate-200 bg-white shadow-sm xl:hidden">
        <button
          className="flex w-full items-center justify-between gap-3 p-3 text-left"
          onClick={onToggleRackList}
          aria-expanded={rackListOpen}
        >
          <span>
            <span className="block text-sm font-semibold">{rackListOpen ? 'Hide racks' : 'Show racks'}</span>
            <span className="text-xs text-slate-500">Selected rack detail is shown below</span>
          </span>
          <Badge tone="blue">{racks.length} racks</Badge>
        </button>
        {rackListOpen && <div className="border-t border-slate-200">{rackList}</div>}
      </div>
      <div className="hidden rounded-lg border border-slate-200 bg-white shadow-sm xl:block">
        <div className="flex items-center justify-between border-b border-slate-200 p-3">
          <span className="text-sm font-semibold">{racks.length} racks</span>
          <Badge tone="blue">Scope: {workspace.name} only</Badge>
        </div>
        {rackList}
      </div>
    </>
  )
}
