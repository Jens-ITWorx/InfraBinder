import { useMemo, useState } from 'react'
import type { KnownIssue, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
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
import { formatDateLabel } from '../../lib/browserFiles'
import type { ObjectFocus } from '../../lib/objectFocus'
import { tagNames } from '../../lib/tags'
import { describeLinkedObject } from '../../lib/workspaceFormatting'
import { useObjectFocus } from '../shared/useObjectFocus'

type KnownIssuesViewProps = {
  workspace: Workspace
  data: LocalFirstData
  issues: KnownIssue[]
  onCreate: () => void
  onEdit: (issue: KnownIssue) => void
  onArchive: (issue: KnownIssue) => void
  onDelete: (issue: KnownIssue) => void
  lifecycle: LifecycleHandlers<KnownIssue>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}

export function KnownIssuesView({
  workspace,
  data,
  issues,
  onCreate,
  onEdit,
  onArchive,
  onDelete,
  lifecycle,
  attachmentHandlers,
  objectFocus,
}: KnownIssuesViewProps) {
  const [selectedId, setSelectedId] = useState(issues[0]?.id ?? '')
  const selected = issues.find((issue) => issue.id === selectedId) ?? issues[0]
  const groups = useMemo<ObjectListGroup<KnownIssue>[]>(() => [
    { id: 'active', title: 'Active investigations', description: 'Current symptoms, impact and operational workarounds.', items: issues.filter((issue) => issue.status !== 'resolved') },
    { id: 'resolved', title: 'Resolved knowledge', description: 'Verified permanent fixes kept for reuse.', items: issues.filter((issue) => issue.status === 'resolved') },
  ], [issues])
  const resolvedCount = issues.filter((issue) => issue.status === 'resolved').length
  const resolutionRate = issues.length ? (resolvedCount / issues.length) * 100 : 100
  useObjectFocus(objectFocus, issues, setSelectedId)
  return (
    <SplitObjectView
      title="Known Issues"
      description={`Reusable troubleshooting knowledge and workarounds inside ${workspace.name}.`}
      list={issues}
      listGroups={groups}
      listSummary={`${issues.length} known issues`}
      overview={<CollectionInsights score={resolutionRate} scoreLabel="Resolution" detail="Reusable issue knowledge" totalLabel="Issues" totalValue={issues.length} secondaryLabel="Active" secondaryValue={issues.length - resolvedCount} segments={[
        { label: 'Active', value: issues.length - resolvedCount, tone: 'amber' },
        { label: 'Resolved', value: resolvedCount, tone: 'emerald' },
      ]} />}
      emptyListText="No known issues documented yet."
      selectedId={selected?.id}
      getId={(issue) => issue.id}
      renderRow={(issue) => <ObjectRow type="Known Issue" title={issue.title} meta={`${issue.status.replaceAll('_', ' ')} · last observed ${formatDateLabel(issue.lastObserved, 'Unknown')}`} badge={issue.status.replaceAll('_', ' ')} selected={issue.id === selected?.id} />}
      onSelect={setSelectedId}
      onAdd={onCreate}
      detail={selected ? (
        <DetailPanel
          title={selected.title}
          subtitle={`${selected.status.replaceAll('_', ' ')} · reusable support knowledge`}
          actions={['Mark as reviewed', 'Needs review', 'Edit', 'Archive', 'Delete']}
          actionHandlers={{
            'Mark as reviewed': () => lifecycle.onMarkReviewed(selected),
            'Needs review': () => lifecycle.onMarkNeedsReview(selected),
            Edit: () => onEdit(selected),
            Archive: () => onArchive(selected),
            Delete: () => onDelete(selected),
          }}
        >
          <div className="flex flex-wrap gap-2">
            <Badge tone={selected.status === 'resolved' ? 'green' : 'amber'}>{selected.status.replaceAll('_', ' ')}</Badge>
            <Badge>{selected.linkedObjectIds.length} linked objects</Badge>
          </div>
          <InfoGrid rows={[
            ['Linked object', selected.linkedObjectIds.map((id) => describeLinkedObject(data, id)).join(', ') || 'None'],
            ['Last observed', formatDateLabel(selected.lastObserved, 'Unknown')],
            ['Tags', tagNames(data, selected)],
          ]} />
          <ReviewMetadataCard item={selected} />
          <Section title="Symptoms"><p className="text-sm leading-6 text-slate-700">{selected.symptoms}</p></Section>
          <Section title="Impact"><p className="text-sm leading-6 text-slate-700">{selected.impact}</p></Section>
          <Section title="Workaround"><div className="w-full rounded-md border border-indigo-200 bg-slate-50 p-3 text-sm leading-6 text-indigo-800">{selected.workaround}</div></Section>
          <Section title="Permanent fix"><p className="text-sm leading-6 text-slate-700">{selected.permanentFix || 'No permanent fix documented yet.'}</p></Section>
          <AttachmentSection workspace={workspace} data={data} linkedObjectType="knownIssue" linkedObjectId={selected.id} handlers={attachmentHandlers} />
          <ActivityCard events={entityActivity(data, selected.id)} />
        </DetailPanel>
      ) : <EmptyState text="No known issues documented yet. Add one to preserve symptoms, impact and verified workarounds." action={<button type="button" className="ib-primary-button" onClick={onCreate}>Add known issue</button>} />}
    />
  )
}
