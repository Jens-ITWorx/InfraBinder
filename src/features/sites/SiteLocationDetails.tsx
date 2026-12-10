import type { Location, Site } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { getSiteName } from '../../lib/workspaceSelectors'
import {
  ActivityCard,
  AttachmentSection,
  DetailPanel,
  InfoGrid,
  ReviewMetadataCard,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import { entityActivity } from '../shared/viewHelpers'
import {
  KnownIssuesSection,
  LinkedAssetsSection,
  LinkedServicesSection,
  LocationsSection,
  NetworkObjectsSection,
  ProceduresSection,
  RacksSection,
  SiteLocationNotesSection,
} from './SiteLocationDetailSections'
import { getLocationDetailRelations, getSiteDetailRelations } from './siteLocationRelations'

const reviewActions = ['Mark as reviewed', 'Mark as needs review', 'Set review interval', 'Clear review date']

export function SiteDetail({
  site,
  data,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  site: Site
  data: LocalFirstData
  onEdit: (site: Site) => void
  onArchive: (site: Site) => void
  onDelete: (site: Site) => void
  lifecycle: LifecycleHandlers<Site>
  attachmentHandlers: AttachmentHandlers
}) {
  const { locations, assets, services, issues, procedures, networkObjects, racks } = getSiteDetailRelations(site, data)
  return (
    <DetailPanel title={site.name} subtitle={`${site.type} - ${site.address || 'No address documented'}`} actions={[...reviewActions, 'Edit', 'Archive', 'Delete']} actionHandlers={{ 'Mark as reviewed': () => lifecycle.onMarkReviewed(site), 'Mark as needs review': () => lifecycle.onMarkNeedsReview(site), 'Set review interval': () => lifecycle.onSetReviewInterval(site), 'Clear review date': () => lifecycle.onClearReviewDate(site), Edit: () => onEdit(site), Archive: () => onArchive(site), Delete: () => onDelete(site) }}>
      <ReviewMetadataCard item={site} />
      <InfoGrid rows={[
        ['Type', site.type],
        ['Address', site.address || 'Not documented'],
        ['Primary contact', site.primaryContact || 'Not documented'],
      ]} />
      <SiteLocationNotesSection text={site.notes} emptyText="No site notes documented yet." />
      <LocationsSection locations={locations} />
      <LinkedAssetsSection assets={assets} />
      <LinkedServicesSection services={services} />
      <KnownIssuesSection issues={issues} />
      <ProceduresSection procedures={procedures} />
      <NetworkObjectsSection networkObjects={networkObjects} />
      <RacksSection racks={racks} />
      <AttachmentSection workspace={data.workspaces.find((item) => item.id === site.workspaceId) ?? data.workspaces[0]} data={data} linkedObjectType="site" linkedObjectId={site.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, site.id)} />
    </DetailPanel>
  )
}

export function LocationDetail({
  location,
  data,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  location: Location
  data: LocalFirstData
  onEdit: (location: Location) => void
  onArchive: (location: Location) => void
  onDelete: (location: Location) => void
  lifecycle: LifecycleHandlers<Location>
  attachmentHandlers: AttachmentHandlers
}) {
  const { assets, services, issues, procedures, networkObjects, racks } = getLocationDetailRelations(location, data)
  return (
    <DetailPanel title={location.name} subtitle={`${location.type || 'Location'} - ${getSiteName(data, location.siteId)}`} actions={[...reviewActions, 'Edit', 'Archive', 'Delete']} actionHandlers={{ 'Mark as reviewed': () => lifecycle.onMarkReviewed(location), 'Mark as needs review': () => lifecycle.onMarkNeedsReview(location), 'Set review interval': () => lifecycle.onSetReviewInterval(location), 'Clear review date': () => lifecycle.onClearReviewDate(location), Edit: () => onEdit(location), Archive: () => onArchive(location), Delete: () => onDelete(location) }}>
      <ReviewMetadataCard item={location} />
      <InfoGrid rows={[
        ['Site', getSiteName(data, location.siteId)],
        ['Type', location.type || 'Not documented'],
        ['Floor', location.floor || 'Not documented'],
        ['Room', location.room || 'Not documented'],
      ]} />
      <SiteLocationNotesSection text={location.notes} emptyText="No location notes documented yet." />
      <LinkedAssetsSection assets={assets} />
      <LinkedServicesSection services={services} />
      <KnownIssuesSection issues={issues} />
      <ProceduresSection procedures={procedures} />
      <NetworkObjectsSection networkObjects={networkObjects} />
      <RacksSection racks={racks} />
      <AttachmentSection workspace={data.workspaces.find((item) => item.id === location.workspaceId) ?? data.workspaces[0]} data={data} linkedObjectType="location" linkedObjectId={location.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, location.id)} />
    </DetailPanel>
  )
}
