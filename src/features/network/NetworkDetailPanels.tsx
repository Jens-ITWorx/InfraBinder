import type { Asset, Contract, IpAddressRecord, KnownIssue, Location, NetworkObject, Service, Vendor } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { getLocationName, getSiteName } from '../../lib/workspaceSelectors'
import { buildNetworkMissingInformation } from '../../lib/networkReports'
import { connectedPort, isPort, portName } from '../../lib/networkPorts'
import { networkTypeLabel } from '../../lib/networkUtils'
import { tagNames } from '../../lib/tags'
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
  IpAddressRelationContext,
  NetworkIssuesSection,
  NetworkMissingInfoSection,
  NetworkNotesSection,
  NetworkRelationContext,
} from './NetworkDetailSections'

const reviewActions = ['Mark as reviewed', 'Mark as needs review', 'Set review interval', 'Clear review date']

export function IpAddressRecordDetail({
  record,
  data,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
}: {
  record: IpAddressRecord
  data: LocalFirstData
  onEdit: (record: IpAddressRecord) => void
  onArchive: (record: IpAddressRecord) => void
  onDelete: (record: IpAddressRecord) => void
  lifecycle: LifecycleHandlers<IpAddressRecord>
}) {
  const workspace = data.workspaces.find((item) => item.id === record.workspaceId) ?? data.workspaces[0]
  const subnet = record.subnetId ? data.networkObjects.find((item) => item.id === record.subnetId) : undefined
  const asset = record.linkedAssetId ? data.assets.find((item) => item.id === record.linkedAssetId) : undefined
  const networkObject = record.linkedNetworkObjectId ? data.networkObjects.find((item) => item.id === record.linkedNetworkObjectId) : undefined
  const linkedServices = record.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)).filter(Boolean) as Service[]
  return (
    <DetailPanel title={record.ipAddress} subtitle={`IP registry record - ${record.status}`} actions={[...reviewActions, 'Edit', 'Archive', 'Delete']} actionHandlers={{ 'Mark as reviewed': () => lifecycle.onMarkReviewed(record), 'Mark as needs review': () => lifecycle.onMarkNeedsReview(record), 'Set review interval': () => lifecycle.onSetReviewInterval(record), 'Clear review date': () => lifecycle.onClearReviewDate(record), Edit: () => onEdit(record), Archive: () => onArchive(record), Delete: () => onDelete(record) }}>
      <ScopeBadge workspace={workspace} />
      <ReviewMetadataCard item={record} />
      <InfoGrid rows={[
        ['Status', record.status],
        ['Subnet', subnet ? `${subnet.name}${subnet.cidr ? ` - ${subnet.cidr}` : ''}` : 'Not linked'],
        ['Linked asset', asset?.name ?? 'Not linked'],
        ['Linked network object', networkObject?.name ?? 'Not linked'],
        ['Tags', tagNames(data, record)],
      ]} />
      <IpAddressRelationContext status={record.status} services={linkedServices} networkItems={[subnet?.name ?? '', networkObject?.name ?? ''].filter(Boolean)} assetName={asset?.name} />
      <NetworkNotesSection text={record.notes} />
      <ActivityCard events={entityActivity(data, record.id)} />
    </DetailPanel>
  )
}

export function NetworkDetail({
  networkObject,
  data,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  networkObject: NetworkObject
  data: LocalFirstData
  onEdit: (networkObject: NetworkObject) => void
  onArchive: (networkObject: NetworkObject) => void
  onDelete: (networkObject: NetworkObject) => void
  lifecycle: LifecycleHandlers<NetworkObject>
  attachmentHandlers: AttachmentHandlers
}) {
  const workspace = data.workspaces.find((item) => item.id === networkObject.workspaceId) ?? data.workspaces[0]
  const parent = data.networkObjects.find((item) => item.id === networkObject.parentNetworkObjectId)
  const farEnd = isPort(networkObject) ? connectedPort(data.networkObjects, networkObject) : undefined
  const linkedAssets = networkObject.linkedAssetIds.map((id) => data.assets.find((asset) => asset.id === id)).filter(Boolean) as Asset[]
  const linkedServices = networkObject.linkedServiceIds.map((id) => data.services.find((service) => service.id === id)).filter(Boolean) as Service[]
  const linkedLocations = networkObject.linkedLocationIds.map((id) => data.locations.find((location) => location.id === id)).filter(Boolean) as Location[]
  const linkedVendors = networkObject.linkedVendorIds.map((id) => data.vendors.find((vendor) => vendor.id === id)).filter(Boolean) as Vendor[]
  const linkedContracts = networkObject.linkedContractIds.map((id) => data.contracts.find((contract) => contract.id === id)).filter(Boolean) as Contract[]
  const linkedIssues = networkObject.linkedKnownIssueIds.map((id) => data.knownIssues.find((issue) => issue.id === id)).filter(Boolean) as KnownIssue[]
  const missing = buildNetworkMissingInformation(data, networkObject.workspaceId).filter((item) => item.objectId === networkObject.id)
  return (
    <DetailPanel title={networkObject.name} subtitle={`${networkTypeLabel(networkObject.networkType)} - ${networkObject.status}`} actions={[...reviewActions, 'Edit', 'Archive', 'Delete']} actionHandlers={{ 'Mark as reviewed': () => lifecycle.onMarkReviewed(networkObject), 'Mark as needs review': () => lifecycle.onMarkNeedsReview(networkObject), 'Set review interval': () => lifecycle.onSetReviewInterval(networkObject), 'Clear review date': () => lifecycle.onClearReviewDate(networkObject), Edit: () => onEdit(networkObject), Archive: () => onArchive(networkObject), Delete: () => onDelete(networkObject) }}>
      <ScopeBadge workspace={workspace} />
      <ReviewMetadataCard item={networkObject} />
      <InfoGrid rows={[
        ['Type', networkTypeLabel(networkObject.networkType)],
        ['Site', networkObject.siteId ? getSiteName(data, networkObject.siteId) : 'Not linked'],
        ['Location', networkObject.locationId ? getLocationName(data, networkObject.locationId) : 'Not linked'],
        ['VLAN ID', networkObject.vlanId ? String(networkObject.vlanId) : 'Not documented'],
        ['CIDR', networkObject.cidr || 'Not documented'],
        ['Gateway', networkObject.gateway || 'Not documented'],
        ['IP address', networkObject.ipAddress || 'Not documented'],
        ['DNS name', networkObject.dnsName || 'Not documented'],
        ['MAC address', networkObject.macAddress || 'Not documented'],
        ['DHCP', networkObject.dhcpEnabled ? 'Enabled' : 'Not enabled or unknown'],
        ['Port label', networkObject.portLabel || 'Not documented'],
        ...(isPort(networkObject) ? [['Connected to', farEnd ? portName(data.networkObjects, farEnd) : 'Not documented'] as [string, string]] : []),
        ['Parent', parent?.name ?? 'None'],
        ['Tags', tagNames(data, networkObject)],
      ]} />
      <Section title="Description"><p className="text-sm leading-6 text-slate-700">{networkObject.description || 'No description documented.'}</p></Section>
      <NetworkRelationContext assets={linkedAssets} services={linkedServices} locations={linkedLocations} vendors={linkedVendors} contracts={linkedContracts} />
      <NetworkIssuesSection issues={linkedIssues} />
      <NetworkMissingInfoSection fields={missing.map((item) => item.field)} onAddInfo={() => onEdit(networkObject)} />
      <NetworkNotesSection text={networkObject.notes} />
      <AttachmentSection workspace={workspace} data={data} linkedObjectType="networkObject" linkedObjectId={networkObject.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, networkObject.id)} />
    </DetailPanel>
  )
}
