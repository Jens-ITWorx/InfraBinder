import { useRef, useState, type ReactNode } from 'react'
import { Activity, ArrowRight, CheckCircle2, ChevronDown, ClipboardCheck, Download, Inbox, ListChecks, Network, ShieldCheck } from 'lucide-react'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AppSettings } from '../../lib/settings'
import type { ViewId, ScopedWorkspaceData } from '../../types/appContracts'
import type { Workspace } from '../../types'
import { PageHeader } from '../../components/panels/PageHeader'
import { buildWorkspaceDashboardModel } from './dashboardModel'
import { formatRelativeTime } from './dashboardCalculations'
import { ActionButton } from '../../components/panels/FeatureCard'
import { WorkspaceSignalMap } from './WorkspaceSignalMap'
import './workspaceDashboard.css'

type WorkspaceDashboardProps = {
  workspace: Workspace
  data: LocalFirstData
  scoped: ScopedWorkspaceData
  settings: AppSettings
  setView: (view: ViewId) => void
  attachmentsSection: ReactNode
}

export function WorkspaceDashboard({ workspace, data, scoped, settings, setView, attachmentsSection }: WorkspaceDashboardProps) {
  const [showAllTasks, setShowAllTasks] = useState(false)
  const attachmentPanel = useRef<HTMLDivElement>(null)
  const dashboard = buildWorkspaceDashboardModel({ workspace, data, scoped, settings })
  const openIssues = scoped.knownIssues.filter((issue) => issue.status !== 'resolved').length
  const healthIssues = dashboard.workspaceHealth.sections.filter((section) => section.severity !== 'ok').length
  const priorityTasks = [
    { sectionId: 'review', label: 'Review overdue documentation', count: dashboard.cockpit.reviewOverdue, detail: 'Overdue records', target: 'missing-info' as ViewId, tone: 'rose', icon: ClipboardCheck },
    { sectionId: 'network', label: 'Resolve network documentation gaps', count: dashboard.cockpit.networkDocumentationGaps, detail: 'Network gaps', target: 'network' as ViewId, tone: 'indigo', icon: Network },
    { sectionId: 'capture', label: 'Process capture inbox', count: dashboard.cockpit.openCaptureNotes, detail: 'Waiting notes', target: 'capture-inbox' as ViewId, tone: 'amber', icon: Inbox },
    { sectionId: 'renewals', label: 'Review renewals', count: dashboard.cockpit.expiringRenewals, detail: 'Expired or due within 90 days', target: 'vendors-renewals' as ViewId, tone: 'amber', icon: ClipboardCheck },
  ].filter((task) => task.count > 0)
  const healthTargets: Record<(typeof dashboard.workspaceHealth.sections)[number]['id'], ViewId> = {
    documentation: 'missing-info',
    review: 'missing-info',
    backup: 'settings',
    renewals: 'vendors-renewals',
    network: 'network',
    capture: 'capture-inbox',
    integrity: 'settings',
    attachments: 'dashboard',
  }
  const healthTasks = dashboard.workspaceHealth.sections
    .filter((section) => section.severity !== 'ok' && !priorityTasks.some((task) => task.sectionId === section.id))
    .map((section) => ({
      sectionId: section.id,
      label: section.label,
      detail: section.summary,
      count: undefined,
      icon: ShieldCheck,
      target: healthTargets[section.id],
      tone: section.severity === 'critical' ? 'rose' : section.severity === 'warning' ? 'amber' : 'indigo',
    }))
  const allTasks = [...priorityTasks, ...healthTasks]
  const visibleTasks = showAllTasks ? allTasks : allTasks.slice(0, 3)

  return (
    <section className="ib-workspace-overview">
      <PageHeader
        title={workspace.name}
        description={workspace.description}
        eyebrow="Operational workspace"
        action={(
          <div className="flex flex-wrap gap-2">
            <ActionButton className="min-h-11" onClick={() => setView('import-export')}><Download size={15} /> Export workspace</ActionButton>
            <ActionButton className="min-h-11" variant="primary" onClick={() => setView('capture-inbox')}><Inbox size={15} /> Capture inbox</ActionButton>
          </div>
        )}
      />

      <div className="ib-dashboard-primary-grid">
        <div className="ib-dashboard-work-queue rounded-lg border border-[#dedce8] bg-white shadow-[0_1px_2px_rgba(26,27,34,0.04)]">
          <PanelHeading title="Needs attention" action="Open review queue" onClick={() => setView('missing-info')} />
          <div className="ib-overview-queue" id="workspace-attention-tasks">
            {visibleTasks.map((task) => (
              <button key={task.label} type="button" className="ib-overview-task" onClick={() => {
                if (task.sectionId === 'attachments') {
                  attachmentPanel.current?.scrollIntoView({ block: 'start' })
                  attachmentPanel.current?.focus({ preventScroll: true })
                } else {
                  setView(task.target)
                }
              }}>
                <span className="ib-overview-task-icon" data-tone={task.tone}><task.icon size={16} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{task.label}</span>
                  <span className="ib-overview-task-detail">{task.detail}{task.count !== undefined && ` · ${task.count}`}</span>
                </span>
                <ArrowRight size={14} className="text-[#aaa7bd]" />
              </button>
            ))}
            {!allTasks.length && <p className="ib-overview-clear"><CheckCircle2 size={17} /> Documentation review is current</p>}
          </div>
          {allTasks.length > 3 && <button className="ib-overview-toggle" type="button" aria-expanded={showAllTasks} aria-controls="workspace-attention-tasks" onClick={() => setShowAllTasks(!showAllTasks)}>{showAllTasks ? 'Show fewer tasks' : `Show ${allTasks.length - 3} more tasks`}<ChevronDown size={15} /></button>}
          <div className="mt-auto grid grid-cols-3 gap-px border-t border-[#eeecf3] bg-[#eeecf3]">
            <OverviewMetric label="Active assets" value={scoped.assets.length} />
            <OverviewMetric label="Open issues" value={openIssues} warning={openIssues > 0} />
            <OverviewMetric label="Health signals" value={healthIssues} warning={healthIssues > 0} />
          </div>
          <div className="flex min-h-14 items-start gap-2.5 border-t border-[#eeecf3] px-4 py-3 text-xs leading-5 text-[#696878]">
            <Activity size={15} className="mt-0.5 shrink-0 text-[#5147e5]" />
            {dashboard.recentActivity[0] ? (
              <><span className="min-w-0 flex-1">{dashboard.recentActivity[0].summary}</span><span className="ib-metadata shrink-0 text-[#777587]">{formatRelativeTime(dashboard.recentActivity[0].timestamp)}</span></>
            ) : (
              <span>Activity history starts with the first saved workspace change.</span>
            )}
          </div>
        </div>

        <WorkspaceSignalMap
          workspaceName={workspace.name}
          scoped={scoped}
          healthScore={dashboard.workspaceHealth.score}
          attentionCount={dashboard.cockpit.needsAttention}
          setView={setView}
        />
      </div>

      <div className="mt-4" ref={attachmentPanel} role="region" aria-label="Workspace attachments" tabIndex={-1}>{attachmentsSection}</div>
    </section>
  )
}

function OverviewMetric({ label, value, warning = false }: { label: string; value: number; warning?: boolean }) {
  return <div className="min-w-0 bg-white p-3 sm:p-4"><span className={`block text-lg font-semibold sm:text-xl ${warning ? 'text-amber-700' : 'text-[#272832]'}`}>{value}</span><span className="mt-1 block text-[11px] leading-4 text-[#777587] sm:text-xs">{label}</span></div>
}

function PanelHeading({ title, action, onClick }: { title: string; action: string; onClick: () => void }) {
  return <div className="ib-overview-queue-heading"><h2><ListChecks size={18} aria-hidden="true" />{title}</h2><button type="button" onClick={onClick}>{action}</button></div>
}
