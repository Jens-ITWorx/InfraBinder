import { Download } from 'lucide-react'
import type { Workspace } from '../../types'
import type { buildWorkspaceHealthReport } from '../../lib/reports'
import { CircularMetric } from '../../components/panels/CircularMetric'
import { MetricBarList } from '../../components/panels/MetricBarList'
import { SettingLine, SettingsSection } from './SettingsPrimitives'

export function ReportingInsightsPanel({
  workspace,
  workspaceHealth,
  onDownloadWorkspaceHealthReport,
  onDownloadAssetLifecycleReport,
  onDownloadExposureReport,
  onDownloadAuditActivityReport,
}: {
  workspace: Workspace
  workspaceHealth: ReturnType<typeof buildWorkspaceHealthReport>
  onDownloadWorkspaceHealthReport: () => void
  onDownloadAssetLifecycleReport: () => void
  onDownloadExposureReport: () => void
  onDownloadAuditActivityReport: () => void
}) {
  return (
    <SettingsSection title="Reporting & Insights" description={`Workspace-scoped Markdown reports for ${workspace.name}. No scanning, monitoring or external discovery.`}>
      <div className="grid items-center gap-5 rounded-lg border border-[#dedce8] bg-[#f8f6fc] p-4 sm:grid-cols-[auto_minmax(0,1fr)]">
        <CircularMetric value={workspaceHealth.score} label="Workspace health" detail="Across 8 operational checks" tone={workspaceHealth.score >= 80 ? 'emerald' : workspaceHealth.score >= 60 ? 'amber' : 'rose'} size="md" />
        <MetricBarList items={workspaceHealth.sections.slice(0, 5).map((section) => ({ label: section.label, value: section.score, tone: section.score >= 80 ? 'emerald' : section.score >= 60 ? 'amber' : 'rose' }))} compact />
      </div>
      <div className="mt-3 grid gap-2 text-sm text-slate-700">
        <SettingLine label="Report scope" value={`${workspace.name} only`} />
        <SettingLine label="Data source" value="local-first browser data" />
      </div>
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Top actions</div>
        <div className="mt-2 space-y-1 text-xs leading-5 text-slate-700">
          {workspaceHealth.topActions.slice(0, 3).map((action) => <div key={action}>- {action}</div>)}
          {!workspaceHealth.topActions.length && <div>No immediate report actions.</div>}
        </div>
      </div>
      <div className="mt-3 grid gap-2">
        <button data-testid="download-workspace-health-report" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white" onClick={onDownloadWorkspaceHealthReport}><Download size={15} /> Workspace Health Report.md</button>
        <button data-testid="download-asset-lifecycle-report" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadAssetLifecycleReport}><Download size={15} /> Asset Lifecycle Report.md</button>
        <button data-testid="download-exposure-report" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadExposureReport}><Download size={15} /> Exposure Documentation Report.md</button>
        <button data-testid="download-audit-activity-report" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadAuditActivityReport}><Download size={15} /> Audit Activity Report.md</button>
      </div>
      <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
        Exposure reporting is documentation-only. InfraBinder does not probe services or verify whether something is publicly reachable.
      </div>
    </SettingsSection>
  )
}
