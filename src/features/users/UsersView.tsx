import { useMemo, useState } from 'react'
import type { Asset, Service, User, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { useDocumentGenerator } from '../../components/documentGenerator'
import type { ObjectFocus } from '../../lib/objectFocus'
import { getLocationName, getSiteName } from '../../lib/workspaceSelectors'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { CollectionInsights } from '../../components/panels/CollectionInsights'
import {
  ActivityCard,
  AttachmentSection,
  DetailPanel,
  InfoGrid,
  ObjectRow,
  ReviewMetadataCard,
  Section,
  SplitObjectView,
  type ObjectListGroup,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { entityActivity } from '../shared/viewHelpers'
import { useObjectFocus } from '../shared/useObjectFocus'

const reviewActions = ['Mark as reviewed', 'Mark as needs review', 'Set review interval', 'Clear review date']

export function UsersView({
  workspace,
  data,
  users,
  onCreate,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
  objectFocus,
}: {
  workspace: Workspace
  data: LocalFirstData
  users: User[]
  onCreate: () => void
  onEdit: (user: User) => void
  onArchive: (user: User) => void
  onDelete: (user: User) => void
  lifecycle: LifecycleHandlers<User>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}) {
  const [selectedId, setSelectedId] = useState(users[0]?.id ?? '')
  const selected = users.find((user) => user.id === selectedId) ?? users[0]
  const groups = useMemo(() => userGroups(users), [users])
  const averageQuality = users.length ? users.reduce((sum, user) => sum + user.qualityScore, 0) / users.length : 0
  const needsReview = users.filter((user) => user.reviewStatus !== 'current').length
  useObjectFocus(objectFocus, users, setSelectedId)
  return (
    <SplitObjectView
      title="Users"
      description={`IT-relevant user context and support notes for ${workspace.name}.`}
      list={users}
      listGroups={groups}
      listSummary={`${users.length} users`}
      overview={<CollectionInsights score={averageQuality} scoreLabel="Review health" detail="Average user documentation" totalLabel="Users" totalValue={users.length} secondaryLabel="Needs review" secondaryValue={needsReview} segments={qualitySegments(users.map((user) => user.qualityScore))} />}
      emptyListText="No IT-relevant users documented yet."
      selectedId={selected?.id}
      getId={(user) => user.id}
      renderRow={(user) => <ObjectRow type="User" title={user.displayName} meta={`${user.department} - ${getLocationName(data, user.locationId)}`} badge={user.role} quality={user.qualityScore} selected={user.id === selected?.id} />}
      onSelect={setSelectedId}
      onAdd={onCreate}
      detail={selected ? <UserDetail user={selected} data={data} onEdit={onEdit} onArchive={onArchive} onDelete={onDelete} lifecycle={lifecycle} attachmentHandlers={attachmentHandlers} /> : <EmptyState text="No IT-relevant users documented yet. Add users when their assets, access notes or support patterns matter for troubleshooting." />}
    />
  )
}

function qualitySegments(scores: number[]) {
  return [
    { label: 'Healthy', value: scores.filter((score) => score >= 80).length, tone: 'emerald' as const },
    { label: 'Improve', value: scores.filter((score) => score >= 60 && score < 80).length, tone: 'amber' as const },
    { label: 'At risk', value: scores.filter((score) => score < 60).length, tone: 'rose' as const },
  ]
}

function userGroups(users: User[]): ObjectListGroup<User>[] {
  const departments = [...new Set(users.map((user) => user.department || 'Unassigned department'))].sort((a, b) => a.localeCompare(b))
  return departments.map((department) => ({
    id: department,
    title: department,
    description: 'Users grouped by department or ownership area.',
    items: users.filter((user) => (user.department || 'Unassigned department') === department),
  }))
}

function UserDetail({
  user,
  data,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
}: {
  user: User
  data: LocalFirstData
  onEdit: (user: User) => void
  onArchive: (user: User) => void
  onDelete: (user: User) => void
  lifecycle: LifecycleHandlers<User>
  attachmentHandlers: AttachmentHandlers
}) {
  const assets = user.assetIds.map((id) => data.assets.find((asset) => asset.id === id)).filter(Boolean) as Asset[]
  const services = user.serviceIds.map((id) => data.services.find((service) => service.id === id)).filter(Boolean) as Service[]
  const openGenerator = useDocumentGenerator()
  return (
    <DetailPanel title={user.displayName} subtitle={`${user.department} - ${getLocationName(data, user.locationId)}`} actions={['Generate user fiche', ...reviewActions, 'Edit', 'Archive', 'Delete']} actionHandlers={{ 'Generate user fiche': () => openGenerator({ documentType: 'user fiche', scope: 'user', scopeId: user.id }), 'Mark as reviewed': () => lifecycle.onMarkReviewed(user), 'Mark as needs review': () => lifecycle.onMarkNeedsReview(user), 'Set review interval': () => lifecycle.onSetReviewInterval(user), 'Clear review date': () => lifecycle.onClearReviewDate(user), Edit: () => onEdit(user), Archive: () => onArchive(user), Delete: () => onDelete(user) }}>
      <ReviewMetadataCard item={user} />
      <InfoGrid rows={[
        ['Username', user.username],
        ['Email', user.email],
        ['Role', user.role],
        ['Site', getSiteName(data, user.siteId)],
      ]} />
      <Section title="Assets">{assets.map((asset) => <Badge key={asset.id} tone="asset">{asset.name}</Badge>)}</Section>
      <Section title="Services">{services.map((service) => <Badge key={service.id} tone="service">{service.name}</Badge>)}</Section>
      <Section title="Access notes"><p className="text-sm leading-6 text-slate-700">{user.accessNotes}</p></Section>
      <Section title="Support notes"><p className="text-sm leading-6 text-slate-700">{user.supportNotes}</p></Section>
      <AttachmentSection workspace={data.workspaces.find((item) => item.id === user.workspaceId) ?? data.workspaces[0]} data={data} linkedObjectType="user" linkedObjectId={user.id} handlers={attachmentHandlers} />
      <ActivityCard events={entityActivity(data, user.id)} />
    </DetailPanel>
  )
}
