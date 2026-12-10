import type { CaptureStatus, Workspace } from '../../types'
import { buildCaptureTriageBoard, captureTitle, isActiveCaptureStatus } from '../../lib/capture'
import { Badge } from '../../components/panels/StatusBadge'
import { CaptureMetricCard } from './CaptureCards'

type CaptureBoard = ReturnType<typeof buildCaptureTriageBoard>

export function CaptureMetricStrip({
  board,
  statusFilter,
  onStatusFilterChange,
}: {
  board: CaptureBoard
  statusFilter: CaptureStatus | 'active' | 'all'
  onStatusFilterChange: (status: CaptureStatus | 'active' | 'all') => void
}) {
  return (
    <div className="-mx-1 mb-4 flex snap-x gap-3 overflow-x-auto px-1 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-6">
      {board.columns.map((column) => (
        <CaptureMetricCard
          key={column.id}
          label={column.title}
          count={column.notes.length}
          description={column.description}
          tone={isActiveCaptureStatus(column.id) ? 'amber' : 'slate'}
          active={statusFilter === column.id}
          onClick={() => onStatusFilterChange(column.id)}
        />
      ))}
    </div>
  )
}

export function CaptureTriageBoardPanel({
  workspace,
  board,
  onStatusFilterChange,
}: {
  workspace: Workspace
  board: CaptureBoard
  onStatusFilterChange: (status: CaptureStatus | 'active' | 'all') => void
}) {
  return (
    <div className="mb-4 hidden rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:block">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-950">Triage board</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{board.activeCount} active captures across {workspace.name}; processed and dismissed notes remain available for traceability.</p>
        </div>
        <Badge tone={board.activeCount ? 'amber' : 'green'}>{board.activeCount ? `${board.activeCount} active` : 'No active captures'}</Badge>
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {board.columns.map((column) => (
          <div key={column.id} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-950">{column.title}</div>
              <Badge tone={isActiveCaptureStatus(column.id) ? 'amber' : 'slate'}>{column.notes.length}</Badge>
            </div>
            <div className="mt-2 space-y-2">
              {column.notes.slice(0, 3).map((note) => (
                <button key={note.id} type="button" className="block w-full rounded-md border border-slate-200 bg-white p-2 text-left text-xs leading-5 text-slate-700 hover:bg-slate-100" onClick={() => onStatusFilterChange(column.id)}>
                  <span className="block truncate font-medium text-slate-950">{captureTitle(note)}</span>
                  <span className="block truncate">{note.captureType.replaceAll('_', ' ')}</span>
                </button>
              ))}
              {!column.notes.length && <div className="rounded-md border border-dashed border-slate-200 bg-white p-2 text-xs leading-5 text-slate-500">No captures here.</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
