import { Database, Download } from 'lucide-react'
import type { DataIntegrityReport } from '../../lib/dataIntegrity'
import { Badge } from '../../components/panels/StatusBadge'
import { EmptyState } from '../../components/panels/EmptyState'
import { IntegrityCount, SettingsSection } from './SettingsPrimitives'
import { integrityTone } from './settingsToneHelpers'

export function DataIntegrityPanel({
  integrityReport,
  onRunIntegrityScan,
  onDownloadIntegrityReport,
}: {
  integrityReport: DataIntegrityReport | null
  onRunIntegrityScan: () => void
  onDownloadIntegrityReport: () => void
}) {
  return (
    <SettingsSection title="Data Integrity" description="Scan local browser data for broken links, cross-workspace relations, duplicate IDs and attachment blob gaps.">
      <div className="grid gap-2 sm:grid-cols-2">
        <button data-testid="run-integrity-scan" className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white" onClick={onRunIntegrityScan}><Database size={15} /> Run integrity scan</button>
        <button data-testid="download-integrity-report" className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onDownloadIntegrityReport}><Download size={15} /> Export integrity report</button>
      </div>
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-700">
        This scanner is read-only. No automatic fixes are applied.
      </div>
      {integrityReport && (
        <div data-testid="integrity-report-results" className="mt-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <IntegrityCount label="Critical" value={integrityReport.counts.critical} severity="critical" />
            <IntegrityCount label="Warning" value={integrityReport.counts.warning} severity="warning" />
            <IntegrityCount label="Info" value={integrityReport.counts.info} severity="info" />
          </div>
          <div className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white">
            {integrityReport.items.slice(0, 20).map((item) => (
              <div key={item.id} className="border-b border-slate-100 p-3 last:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                  <Badge tone={integrityTone(item.severity)}>{item.severity}</Badge>
                </div>
                <div className="mt-1 text-xs leading-5 text-slate-600">{item.detail}</div>
                <div className="mt-1 text-xs font-mono text-slate-400">{item.collection}/{item.entityId}</div>
              </div>
            ))}
            {!integrityReport.items.length && <div className="p-3"><EmptyState text="No integrity issues found in local browser data." /></div>}
          </div>
        </div>
      )}
    </SettingsSection>
  )
}
