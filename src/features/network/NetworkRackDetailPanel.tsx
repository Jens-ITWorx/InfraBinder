import type { Rack, RackUnit, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { buildRackLayout } from '../../lib/networkReports'
import { getLocationName, getSiteName } from '../../lib/workspaceSelectors'
import { Badge } from '../../components/panels/StatusBadge'
import {
  ActivityCard,
  AttachmentSection,
  DetailPanel,
  InfoGrid,
  MissingChecklist,
  ReviewMetadataCard,
  ScopeBadge,
  Section,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { tagNames } from '../../lib/tags'
import { entityActivity } from '../shared/viewHelpers'
import { RackUnitGrid } from './NetworkRackUnitGrid'

const reviewActions = ['Mark as reviewed', 'Mark as needs review', 'Set review interval', 'Clear review date']

export function NetworkRackDetailPanel({
  workspace,
  data,
  selectedRack,
  layout,
  onCreateRackUnit,
  onEditRack,
  onArchiveRack,
  onDeleteRack,
  onEditRackUnit,
  onArchiveRackUnit,
  lifecycle,
  attachmentHandlers,
}: {
  workspace: Workspace
  data: LocalFirstData
  selectedRack: Rack
  layout: ReturnType<typeof buildRackLayout>
  onCreateRackUnit: (rackId: string) => void
  onEditRack: (rack: Rack) => void
  onArchiveRack: (rack: Rack) => void
  onDeleteRack: (rack: Rack) => void
  onEditRackUnit: (unit: RackUnit) => void
  onArchiveRackUnit: (unit: RackUnit) => void
  lifecycle: LifecycleHandlers<Rack>
  attachmentHandlers: AttachmentHandlers
}) {
  const selectedUnits = layout.units.filter((unit) => unit.rackId === selectedRack.id)
  const unitMap = new Map<number, typeof selectedUnits>()
  selectedUnits.forEach((unit) => unitMap.set(unit.unit, [...(unitMap.get(unit.unit) ?? []), unit]))
  const visualUnits = Array.from({ length: selectedRack.heightU }, (_, index) => selectedRack.heightU - index)

  return (
    <DetailPanel
      title={selectedRack.name}
      subtitle={`${selectedRack.heightU}U rack - ${getLocationName(data, selectedRack.locationId)}`}
      actions={[...reviewActions, 'Add unit', 'Edit', 'Archive', 'Delete']}
      actionHandlers={{
        'Mark as reviewed': () => lifecycle.onMarkReviewed(selectedRack),
        'Mark as needs review': () => lifecycle.onMarkNeedsReview(selectedRack),
        'Set review interval': () => lifecycle.onSetReviewInterval(selectedRack),
        'Clear review date': () => lifecycle.onClearReviewDate(selectedRack),
        'Add unit': () => onCreateRackUnit(selectedRack.id),
        Edit: () => onEditRack(selectedRack),
        Archive: () => onArchiveRack(selectedRack),
        Delete: () => onDeleteRack(selectedRack),
      }}
    >
      <ScopeBadge workspace={workspace} />
      <ReviewMetadataCard item={selectedRack} />
      <InfoGrid rows={[
        ['Site', getSiteName(data, selectedRack.siteId)],
        ['Location', getLocationName(data, selectedRack.locationId)],
        ['Height', `${selectedRack.heightU}U`],
        ['Assigned units', String(selectedUnits.length)],
        ['Tags', tagNames(data, selectedRack)],
      ]} />
      <RackUnitGrid visualUnits={visualUnits} unitMap={unitMap} onEditRackUnit={onEditRackUnit} onArchiveRackUnit={onArchiveRackUnit} />
      <Section title="Rack position gaps">
        {layout.missingRackPositions.length ? <MissingChecklist fields={layout.missingRackPositions.map((item) => `${item.objectName}: ${item.field}`)} /> : <Badge tone="green">No rack position gaps</Badge>}
      </Section>
      <Section title="Notes"><p className="text-sm leading-6 text-slate-700">{selectedRack.notes || 'No rack notes documented.'}</p></Section>
      <AttachmentSection workspace={workspace} data={data} linkedObjectType="rack" linkedObjectId={selectedRack.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, selectedRack.id)} />
    </DetailPanel>
  )
}
