import { Copy, FileText } from 'lucide-react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import { AttachmentSection } from '../../components/objectDetail/ObjectDetailPrimitives'
import { EmptyState } from '../../components/panels/EmptyState'
import type { FieldTarget } from './FieldModeTypes'

export function SelectedFieldContextPanel({
  workspace,
  data,
  activeTarget,
  attachmentHandlers,
  onCopyDocument,
}: {
  workspace: Workspace
  data: LocalFirstData
  activeTarget: FieldTarget | null
  attachmentHandlers: AttachmentHandlers
  onCopyDocument: (target: FieldTarget) => void
}) {
  return (
    <aside className="space-y-4">
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <FileText size={17} className="text-indigo-700" />
          <h2 className="text-sm font-semibold text-slate-950">Selected field context</h2>
        </div>
        {activeTarget ? (
          <div className="mt-3 space-y-3">
            <div>
              <div className="text-base font-semibold text-slate-950">{'name' in activeTarget.item ? activeTarget.item.name : activeTarget.item.title}</div>
              <div className="mt-1 text-sm text-slate-600">{activeTarget.type === 'asset' ? 'Asset evidence target' : 'Procedure lookup target'}</div>
            </div>
            <button className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => onCopyDocument(activeTarget)}>
              <Copy size={15} /> Copy compact Markdown
            </button>
          </div>
        ) : <EmptyState text="Select an asset or procedure to attach evidence and copy compact documentation." />}
      </section>
      {activeTarget && (
        <AttachmentSection
          workspace={workspace}
          data={data}
          linkedObjectType={activeTarget.type}
          linkedObjectId={activeTarget.item.id}
          handlers={attachmentHandlers}
        />
      )}
    </aside>
  )
}
