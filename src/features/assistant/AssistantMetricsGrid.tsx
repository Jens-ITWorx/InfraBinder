type AssistantSummaryCounts = {
  assets: number
  missingInfo: number
  captures: number
  reviewActions: number
}

export function AssistantMetricsGrid({ counts }: { counts: AssistantSummaryCounts }) {
  return (
    <div className="mb-5 grid gap-3 md:grid-cols-4">
      <Metric label="Assets" value={counts.assets} />
      <Metric label="Missing info" value={counts.missingInfo} tone="amber" />
      <Metric label="Open captures" value={counts.captures} tone="blue" />
      <Metric label="Review actions" value={counts.reviewActions} tone="indigo" />
    </div>
  )
}

function Metric({ label, value, tone = 'slate' }: { label: string; value: number; tone?: 'slate' | 'blue' | 'amber' | 'indigo' }) {
  const tones = {
    slate: 'border-slate-200 bg-white text-slate-950',
    blue: 'border-blue-200 bg-blue-50 text-blue-950',
    amber: 'border-amber-200 bg-amber-50 text-amber-950',
    indigo: 'border-indigo-200 bg-indigo-50 text-indigo-950',
  }
  return (
    <div className={`rounded-lg border p-4 shadow-sm ${tones[tone]}`}>
      <div className="text-xs font-semibold uppercase tracking-wide opacity-70">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  )
}
