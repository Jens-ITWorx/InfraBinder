import { FileUp, Plus } from 'lucide-react'
import type { IpAddressRecord, NetworkObject, Rack, RackUnit, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { NetworkCsvImportType } from '../../lib/networkTypes'
import type { ObjectFocus } from '../../lib/objectFocus'
import { PageHeader } from '../../components/panels/PageHeader'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { networkTabs } from './networkViewConfig'
import { NetworkTabBar } from './NetworkViewParts'
import { NetworkCsvImportPanel } from './NetworkPanels'
import { NetworkUsagePanel } from './NetworkUsagePanel'
import { NetworkOverviewStats } from './NetworkOverviewStats'
import { NetworkPrimaryContent } from './NetworkPrimaryContent'
import { useNetworkViewState } from './useNetworkViewState'

type NetworkViewProps = {
  workspace: Workspace
  data: LocalFirstData
  networkObjects: NetworkObject[]
  ipAddressRecords: IpAddressRecord[]
  racks: Rack[]
  rackUnits: RackUnit[]
  onCreate: () => void
  onEdit: (networkObject: NetworkObject) => void
  onArchive: (networkObject: NetworkObject) => void
  onDelete: (networkObject: NetworkObject) => void
  onCreateIpRecord: () => void
  onEditIpRecord: (record: IpAddressRecord) => void
  onArchiveIpRecord: (record: IpAddressRecord) => void
  onDeleteIpRecord: (record: IpAddressRecord) => void
  onCreateRack: () => void
  onEditRack: (rack: Rack) => void
  onArchiveRack: (rack: Rack) => void
  onDeleteRack: (rack: Rack) => void
  onCreateRackUnit: (rackId: string) => void
  onEditRackUnit: (unit: RackUnit) => void
  onArchiveRackUnit: (unit: RackUnit) => void
  onImportCsv: (importType: NetworkCsvImportType, csv: string) => { importedCount: number; skippedCount: number; warningCount: number }
  lifecycle: LifecycleHandlers<NetworkObject>
  ipRecordLifecycle: LifecycleHandlers<IpAddressRecord>
  rackLifecycle: LifecycleHandlers<Rack>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}

export function NetworkView(props: NetworkViewProps) {
  return <WorkspaceNetworkView key={props.workspace.id} {...props} />
}

function WorkspaceNetworkView({
  workspace,
  data,
  networkObjects,
  ipAddressRecords,
  racks,
  rackUnits,
  onCreate,
  onEdit,
  onArchive,
  onDelete,
  onCreateIpRecord,
  onEditIpRecord,
  onArchiveIpRecord,
  onDeleteIpRecord,
  onCreateRack,
  onEditRack,
  onArchiveRack,
  onDeleteRack,
  onCreateRackUnit,
  onEditRackUnit,
  onArchiveRackUnit,
  onImportCsv,
  lifecycle,
  ipRecordLifecycle,
  rackLifecycle,
  attachmentHandlers,
  objectFocus,
}: NetworkViewProps) {
  const networkView = useNetworkViewState({
    workspace,
    data,
    networkObjects,
    ipAddressRecords,
    onImportCsv,
    objectFocus,
  })

  return (
    <section aria-label="Network documentation">
      <PageHeader
        title="Network"
        description={`Addressing, connectivity and physical inventory for ${workspace.name}.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
              onClick={() => document.getElementById('network-csv-import')?.focus()}
            >
              <FileUp size={15} aria-hidden="true" /> Import CSV
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white"
              onClick={networkView.isRackLayout ? onCreateRack : networkView.isIpRegistry ? onCreateIpRecord : onCreate}
            >
              <Plus size={15} aria-hidden="true" /> {networkView.isRackLayout ? 'Add rack' : networkView.isIpRegistry ? 'Add IP record' : 'Add network object'}
            </button>
          </div>
        }
      />
      <NetworkTabBar tabs={networkTabs} activeTab={networkView.activeTab} onChange={networkView.setActiveTab} />
      {networkView.overview && networkView.usage && (
        <>
          <NetworkOverviewStats overview={networkView.overview} rackCount={racks.length} />
          <NetworkUsagePanel workspaceName={workspace.name} usage={networkView.usage} ipAddressRecords={ipAddressRecords} />
        </>
      )}
      <NetworkPrimaryContent
        workspace={workspace}
        data={data}
        isIpRegistry={networkView.isIpRegistry}
        isSwitchMatrix={networkView.isSwitchMatrix}
        isPatchPanels={networkView.isPatchPanels}
        isRackLayout={networkView.isRackLayout}
        currentTabLabel={networkView.currentTab.label}
        networkObjects={networkView.filtered}
        ipAddressRecords={ipAddressRecords}
        racks={racks}
        rackUnits={rackUnits}
        selected={networkView.selected}
        selectedIp={networkView.selectedIp}
        recordListOpen={networkView.recordListOpen}
        switchPortMatrix={networkView.switchPortMatrix}
        patchPanelMapping={networkView.patchPanelMapping}
        rackLayout={networkView.rackLayout}
        onToggleRecordList={() => networkView.setRecordListOpen((open) => !open)}
        onSelectNetworkObject={networkView.selectNetworkObject}
        onSelectIpRecord={networkView.selectIpRecord}
        onEdit={onEdit}
        onArchive={onArchive}
        onDelete={onDelete}
        onEditIpRecord={onEditIpRecord}
        onArchiveIpRecord={onArchiveIpRecord}
        onDeleteIpRecord={onDeleteIpRecord}
        onCreateRack={onCreateRack}
        onEditRack={onEditRack}
        onArchiveRack={onArchiveRack}
        onDeleteRack={onDeleteRack}
        onCreateRackUnit={onCreateRackUnit}
        onEditRackUnit={onEditRackUnit}
        onArchiveRackUnit={onArchiveRackUnit}
        lifecycle={lifecycle}
        ipRecordLifecycle={ipRecordLifecycle}
        rackLifecycle={rackLifecycle}
        attachmentHandlers={attachmentHandlers}
        objectFocus={objectFocus}
      />
      <div className="mt-5">
        <NetworkCsvImportPanel
          workspace={workspace}
          importType={networkView.csvImportType}
          csvText={networkView.csvText}
          preview={networkView.csvPreview}
          result={networkView.csvResult}
          onTypeChange={networkView.setCsvImportType}
          onCsvTextChange={networkView.updateCsvText}
          onImport={networkView.importCsv}
        />
      </div>
    </section>
  )
}
