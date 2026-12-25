import type { Asset, KnownIssue, Procedure, Service } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { useDocumentGenerator } from '../../components/documentGenerator'
import { getLocationName, getSiteName } from '../../lib/workspaceSelectors'
import {
  ActivityCard,
  AttachmentSection,
  DetailPanel,
  InfoGrid,
  ReviewMetadataCard,
  ScopeBadge,
  Section,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { entityActivity } from '../shared/viewHelpers'
import {
  AssetCommercialContext,
  AssetKnownIssuesSection,
  AssetMissingInfoSection,
  AssetNetworkContext,
  AssetQualityCard,
  AssetRackContext,
  AssetRelationshipOverview,
  AssetTagChipList,
} from './AssetDetailSections'

const reviewActions = ['Mark as reviewed', 'Mark as needs review', 'Set review interval', 'Clear review date']

export function AssetDetail({
  asset,
  data,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  asset: Asset
  data: LocalFirstData
  onEdit: (asset: Asset) => void
  onArchive: (asset: Asset) => void
  onDelete: (asset: Asset) => void
  lifecycle: LifecycleHandlers<Asset>
  attachmentHandlers: AttachmentHandlers
}) {
  const services = asset.serviceIds.map((id) => data.services.find((service) => service.id === id)).filter(Boolean) as Service[]
  const procedures = asset.procedureIds.map((id) => data.procedures.find((procedure) => procedure.id === id)).filter(Boolean) as Procedure[]
  const issues = asset.knownIssueIds.map((id) => data.knownIssues.find((issue) => issue.id === id)).filter(Boolean) as KnownIssue[]
  const vendors = data.vendors.filter((vendor) => vendor.workspaceId === asset.workspaceId && vendor.linkedAssetIds.includes(asset.id) && !vendor.archivedAt)
  const licenses = data.licenses.filter((license) => license.workspaceId === asset.workspaceId && license.linkedAssetIds.includes(asset.id) && !license.archivedAt)
  const contracts = data.contracts.filter((contract) => contract.workspaceId === asset.workspaceId && contract.linkedAssetIds.includes(asset.id) && !contract.archivedAt)
  const networkObjects = data.networkObjects.filter((item) =>
    item.workspaceId === asset.workspaceId
    && !item.archivedAt
    && (
      item.linkedAssetIds.includes(asset.id)
      || (asset.locationId && item.linkedLocationIds.includes(asset.locationId))
      || (asset.ipAddress && (item.ipAddress === asset.ipAddress || item.gateway === asset.ipAddress))
    ),
  )
  const rackUnit = data.rackUnits.find((unit) => unit.workspaceId === asset.workspaceId && unit.linkedAssetId === asset.id && !unit.archivedAt)
  const rack = rackUnit ? data.racks.find((item) => item.id === rackUnit.rackId && item.workspaceId === asset.workspaceId && !item.archivedAt) : undefined
  const workspace = data.workspaces.find((item) => item.id === asset.workspaceId)
  const siteName = getSiteName(data, asset.siteId)
  const locationName = getLocationName(data, asset.locationId)
  const commercialItems = [
    ...vendors.map((vendor) => `Vendor: ${vendor.name}`),
    ...licenses.map((license) => `License: ${license.name}`),
    ...contracts.map((contract) => `Contract: ${contract.name}`),
  ]
  const openGenerator = useDocumentGenerator()
  return (
    <DetailPanel title={asset.name} subtitle={`${asset.assetType} - ${asset.status.replaceAll('_', ' ')} - ${getSiteName(data, asset.siteId)} / ${getLocationName(data, asset.locationId)}`} actions={['Generate document', ...reviewActions, 'Edit', 'Archive', 'Delete']} actionHandlers={{ 'Generate document': () => openGenerator({ documentType: 'asset fiche', scope: 'asset', scopeId: asset.id }), 'Mark as reviewed': () => lifecycle.onMarkReviewed(asset), 'Mark as needs review': () => lifecycle.onMarkNeedsReview(asset), 'Set review interval': () => lifecycle.onSetReviewInterval(asset), 'Clear review date': () => lifecycle.onClearReviewDate(asset), Edit: () => onEdit(asset), Archive: () => onArchive(asset), Delete: () => onDelete(asset) }}>
      {workspace && <ScopeBadge workspace={workspace} />}
      <AssetTagChipList tagIds={asset.tagIds} tags={data.tags} />
      <ReviewMetadataCard item={asset} />
      <AssetQualityCard asset={asset} issues={issues} procedures={procedures} services={services} />
      <InfoGrid rows={[
        ['Brand/model', `${asset.brand} ${asset.model}`],
        ['IP address', asset.ipAddress],
        ['MAC address', asset.macAddress],
        ['Asset tag', asset.assetTag],
        ['Serial number', asset.serialNumber || 'Missing'],
        ['Assigned to', data.users.find((user) => user.id === asset.assignedUserId)?.displayName ?? 'Not assigned'],
        ['Rack position', rackUnit ? `${rack?.name ?? 'Unknown rack'} U${rackUnit.unit}` : 'Not documented'],
      ]} />
      <Section title="Notes"><p className="whitespace-pre-line text-sm leading-6 text-slate-700">{asset.notes || 'No notes documented.'}</p></Section>
      <AssetRelationshipOverview services={services} procedures={procedures} issues={issues} siteName={siteName} locationName={locationName} />
      <AssetNetworkContext networkObjects={networkObjects} />
      <AssetRackContext rackUnit={rackUnit} rack={rack} assetName={asset.name} />
      <AssetCommercialContext items={commercialItems} />
      <AssetKnownIssuesSection issues={issues} />
      <AssetMissingInfoSection asset={asset} onAddInfo={() => onEdit(asset)} />
      <AttachmentSection workspace={workspace ?? data.workspaces[0]} data={data} linkedObjectType="asset" linkedObjectId={asset.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, asset.id)} />
    </DetailPanel>
  )
}
