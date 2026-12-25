import type { PackExport, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import {
  documentsForWorkspace,
  type DocumentLifecycleSummary,
} from '../../lib/documents'
import { SeverityCard } from './DocumentPrimitives'
import { CircularMetric } from '../../components/panels/CircularMetric'

export function DocumentationSummaryCards({
  workspace,
  data,
  lifecycle,
  packExports,
}: {
  workspace: Workspace
  data: LocalFirstData
  lifecycle: DocumentLifecycleSummary
  packExports: PackExport[]
}) {
  const savedDocuments = documentsForWorkspace(data, workspace.id)
  const readiness = savedDocuments.length ? ((savedDocuments.length - lifecycle.needsReview.length) / savedDocuments.length) * 100 : 100
  return (
    <div className="mb-5 grid grid-cols-2 gap-2 [&>*]:min-w-0 max-sm:[&_p]:text-xs sm:grid-cols-2 xl:grid-cols-[0.75fr_repeat(3,minmax(0,1fr))]">
      <div className="ib-card flex items-center justify-center p-3"><CircularMetric value={readiness} label="Review ready" detail={`${lifecycle.needsReview.length} require${lifecycle.needsReview.length === 1 ? 's' : ''} attention`} tone={readiness >= 80 ? 'emerald' : readiness >= 60 ? 'amber' : 'rose'} size="sm" /></div>
      <SeverityCard label="Saved documents" count={savedDocuments.length} description="Markdown previews saved from Document Generator." tone="slate" />
      <SeverityCard label="Pack history" count={packExports.length} description="ZIP generations recorded as local metadata." tone="slate" />
      <SeverityCard label="Needs review" count={lifecycle.needsReview.length} description={`${lifecycle.stale.length} stale document${lifecycle.stale.length === 1 ? '' : 's'} · ${workspace.name} only.`} tone="slate" />
    </div>
  )
}
