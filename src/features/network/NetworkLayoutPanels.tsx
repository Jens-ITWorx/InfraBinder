import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import type { Rack, RackUnit, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { buildRackLayout } from '../../lib/networkReports'
import { EmptyState } from '../../components/panels/EmptyState'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { NetworkRackDetailPanel } from './NetworkRackDetailPanel'
import { RackSelectorPanel } from './RackSelectorPanel'
export { PatchPanelMappingPanel } from './NetworkPatchPanelMappingPanel'

export function RackLayoutPanel({
  workspace,
  data,
  racks,
  rackUnits,
  layout,
  onCreateRack,
  onEditRack,
  onArchiveRack,
  onDeleteRack,
  onCreateRackUnit,
  onEditRackUnit,
  onArchiveRackUnit,
  lifecycle,
  attachmentHandlers,
  focusRackId,
}: {
  workspace: Workspace
  data: LocalFirstData
  racks: Rack[]
  rackUnits: RackUnit[]
  layout: ReturnType<typeof buildRackLayout>
  onCreateRack: () => void
  onEditRack: (rack: Rack) => void
  onArchiveRack: (rack: Rack) => void
  onDeleteRack: (rack: Rack) => void
  onCreateRackUnit: () => void
  onEditRackUnit: (unit: RackUnit) => void
  onArchiveRackUnit: (unit: RackUnit) => void
  lifecycle: LifecycleHandlers<Rack>
  attachmentHandlers: AttachmentHandlers
  focusRackId?: string
}) {
  const [selectedRackId, setSelectedRackId] = useState(racks[0]?.id ?? '')
  const [rackListOpen, setRackListOpen] = useState(() => !selectedRackId)
  const selectedRack = racks.find((rack) => rack.id === selectedRackId) ?? racks[0]
  useEffect(() => {
    if (focusRackId && racks.some((rack) => rack.id === focusRackId)) setSelectedRackId(focusRackId)
  }, [focusRackId, racks])
  const selectRack = (id: string) => {
    setSelectedRackId(id)
    setRackListOpen(false)
  }

  if (!racks.length) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <EmptyState text="No racks documented yet. Add racks for server rooms, comms cabinets or wall racks so field support can locate rack-mounted assets." />
        <button className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" onClick={onCreateRack}><Plus size={15} /> Add rack</button>
      </div>
    )
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.65fr)_1.35fr]">
      <RackSelectorPanel
        workspace={workspace}
        data={data}
        racks={racks}
        rackUnits={rackUnits}
        selectedRackId={selectedRack?.id}
        rackListOpen={rackListOpen}
        onToggleRackList={() => setRackListOpen((open) => !open)}
        onSelectRack={selectRack}
      />
      {selectedRack ? (
        <NetworkRackDetailPanel
          workspace={workspace}
          data={data}
          selectedRack={selectedRack}
          layout={layout}
          onCreateRackUnit={onCreateRackUnit}
          onEditRack={onEditRack}
          onArchiveRack={onArchiveRack}
          onDeleteRack={onDeleteRack}
          onEditRackUnit={onEditRackUnit}
          onArchiveRackUnit={onArchiveRackUnit}
          lifecycle={lifecycle}
          attachmentHandlers={attachmentHandlers}
        />
      ) : <EmptyState text="Select a rack to review units, attachments and missing rack position warnings." />}
    </div>
  )
}
