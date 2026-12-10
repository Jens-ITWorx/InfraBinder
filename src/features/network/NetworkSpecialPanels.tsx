import type { Rack, RackUnit, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import {
  buildPatchPanelMapping,
  buildRackLayout,
  buildSwitchPortMatrix,
  exportSwitchPortMatrixCsv,
} from '../../lib/networkReports'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import type { ObjectFocus } from '../../lib/objectFocus'
import { PatchPanelMappingPanel, RackLayoutPanel } from './NetworkLayoutPanels'
import { SwitchPortMatrixPanel } from './NetworkPanels'

export function NetworkSwitchMatrixContent({
  workspace,
  data,
  switchPortMatrix,
}: {
  workspace: Workspace
  data: LocalFirstData
  switchPortMatrix: ReturnType<typeof buildSwitchPortMatrix>
}) {
  return (
    <SwitchPortMatrixPanel
      workspace={workspace}
      rows={switchPortMatrix.rows}
      missingCount={switchPortMatrix.missingLabels.length}
      onDownloadCsv={() => downloadTextFile(`${safeFilename(workspace.name)}-switch-port-matrix.csv`, exportSwitchPortMatrixCsv(data, workspace.id), 'text/csv;charset=utf-8')}
    />
  )
}

export function NetworkPatchPanelContent({
  workspace,
  patchPanelMapping,
}: {
  workspace: Workspace
  patchPanelMapping: ReturnType<typeof buildPatchPanelMapping>
}) {
  return (
    <PatchPanelMappingPanel
      workspace={workspace}
      panels={patchPanelMapping.panels}
      rows={patchPanelMapping.rows}
      missingCount={patchPanelMapping.missingLabels.length}
    />
  )
}

export function NetworkRackLayoutContent({
  workspace,
  data,
  racks,
  rackUnits,
  rackLayout,
  onCreateRack,
  onEditRack,
  onArchiveRack,
  onDeleteRack,
  onCreateRackUnit,
  onEditRackUnit,
  onArchiveRackUnit,
  rackLifecycle,
  attachmentHandlers,
  objectFocus,
}: {
  workspace: Workspace
  data: LocalFirstData
  racks: Rack[]
  rackUnits: RackUnit[]
  rackLayout: ReturnType<typeof buildRackLayout>
  onCreateRack: () => void
  onEditRack: (rack: Rack) => void
  onArchiveRack: (rack: Rack) => void
  onDeleteRack: (rack: Rack) => void
  onCreateRackUnit: () => void
  onEditRackUnit: (unit: RackUnit) => void
  onArchiveRackUnit: (unit: RackUnit) => void
  rackLifecycle: LifecycleHandlers<Rack>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}) {
  return (
    <RackLayoutPanel
      workspace={workspace}
      data={data}
      racks={racks}
      rackUnits={rackUnits}
      layout={rackLayout}
      onCreateRack={onCreateRack}
      onEditRack={onEditRack}
      onArchiveRack={onArchiveRack}
      onDeleteRack={onDeleteRack}
      onCreateRackUnit={onCreateRackUnit}
      onEditRackUnit={onEditRackUnit}
      onArchiveRackUnit={onArchiveRackUnit}
      lifecycle={rackLifecycle}
      attachmentHandlers={attachmentHandlers}
      focusRackId={objectFocus?.objectType === 'Rack' ? objectFocus.objectId : undefined}
    />
  )
}
