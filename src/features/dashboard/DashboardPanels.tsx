import {
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Laptop,
  MapPin,
  Server,
  ShieldAlert,
  Users,
} from 'lucide-react'
import type { ViewId, ScopedWorkspaceData } from '../../types/appContracts'
import type { Workspace } from '../../types'
import type { buildDashboardCockpit } from '../../lib/product'
import type { buildDataSafetyStatus } from '../../lib/dataSafety'
import type { buildWorkspaceHealthReport } from '../../lib/reports'
import { Badge } from '../../components/panels/StatusBadge'
import { DashboardStatCard as StatCard } from './DashboardPrimitives'

type SetView = (view: ViewId) => void
type Cockpit = ReturnType<typeof buildDashboardCockpit>
type DataSafety = ReturnType<typeof buildDataSafetyStatus>
type WorkspaceHealth = ReturnType<typeof buildWorkspaceHealthReport>

export function DashboardBackupWarning({ dataSafety, setView }: { dataSafety: DataSafety; setView: SetView }) {
  if (dataSafety.backup.status === 'ok') return null
  return (
    <div className={`mb-4 rounded-lg border px-4 py-3 text-sm leading-6 ${dataSafety.backup.status === 'critical' ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span><strong>Backup recommended:</strong> {dataSafety.backup.message}</span>
        <button className="rounded-lg border border-current px-3 py-1.5 text-xs font-semibold" onClick={() => setView('settings')}>Open Data Safety</button>
      </div>
    </div>
  )
}

export function DashboardStatGrid({ workspace, scoped, cockpit, openCaptureCount }: { workspace: Workspace; scoped: ScopedWorkspaceData; cockpit: Cockpit; openCaptureCount: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
      <StatCard label="Quality" value={`${workspace.qualityScore}%`} icon={CheckCircle2} tone={workspace.qualityScore >= 80 ? 'green' : 'amber'} />
      <StatCard label="Needs attention" value={cockpit.needsAttention} icon={AlertTriangle} tone={cockpit.needsAttention ? 'amber' : 'green'} />
      <StatCard label="Users" value={scoped.users.length} icon={Users} />
      <StatCard label="Assets" value={scoped.assets.length} icon={Laptop} />
      <StatCard label="Sites" value={scoped.sites.length} icon={MapPin} />
      <StatCard label="Services" value={scoped.services.length} icon={Server} />
      <StatCard label="Known issues" value={scoped.knownIssues.length} icon={ShieldAlert} tone={scoped.knownIssues.length ? 'amber' : 'green'} />
      <StatCard label="Inbox captures" value={openCaptureCount} icon={Inbox} tone={openCaptureCount ? 'amber' : 'green'} />
    </div>
  )
}

export function MobileDashboardShortcuts({ setView }: { setView: SetView }) {
  return (
    <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:hidden">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-950">More dashboard work</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Open focused modules instead of scrolling through every report on mobile.</p>
        </div>
        <Badge tone="blue">Mobile</Badge>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium hover:bg-slate-50" onClick={() => setView('missing-info')}>Lifecycle</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium hover:bg-slate-50" onClick={() => setView('capture-inbox')}>Captures</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium hover:bg-slate-50" onClick={() => setView('vendors-renewals')}>Renewals</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium hover:bg-slate-50" onClick={() => setView('settings')}>Reports</button>
      </div>
    </div>
  )
}

export function WorkspaceHealthPanel({ workspaceHealth, setView }: { workspaceHealth: WorkspaceHealth; setView: SetView }) {
  return (
    <div className="mt-5 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Workspace health report</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Rolls up documentation completeness, review health, backups, renewals, network gaps, capture backlog, integrity and attachments.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={workspaceHealth.score >= 85 ? 'green' : workspaceHealth.score >= 70 ? 'amber' : 'red'}>{workspaceHealth.score}% health</Badge>
          <button className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => setView('settings')}>Open reports</button>
        </div>
      </div>
      <div className="mt-4 grid gap-2 md:grid-cols-4">
        {workspaceHealth.sections.slice(0, 8).map((section) => (
          <div key={section.id} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-800">{section.label}</span>
              <Badge tone={section.severity === 'critical' ? 'red' : section.severity === 'warning' ? 'amber' : section.severity === 'info' ? 'blue' : 'green'}>{section.score}%</Badge>
            </div>
            <div className="mt-1 text-xs leading-5 text-slate-600">{section.summary}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export {
  DashboardActionCockpit,
} from './DashboardActionCockpitPanel'
export {
  CockpitCardsPanel,
  LifecyclePanel,
  ProcedureReviewQueuePanel,
  QualityAndMissingPanel,
  RecentDashboardPanels,
} from './DashboardDetailPanels'
export {
  SavedViewsAndTagsPanel,
} from './DashboardSavedViewsPanel'
