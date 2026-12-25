/** Documentation quality of one record: the share of its quality checks that pass. */
export function QualityBar({ score }: { score: number }) {
  const color = score >= 90 ? 'bg-emerald-500' : score >= 75 ? 'bg-blue-500' : score >= 60 ? 'bg-amber-500' : 'bg-rose-500'
  return (
    <div className="flex items-center gap-2" title="Documentation quality: share of this record's quality checks that pass">
      <span className="text-xs text-slate-500">Quality</span>
      <div className="h-1 w-20 overflow-hidden rounded-full bg-slate-200" role="meter" aria-label="Documentation quality" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score}>
        <div className={`h-full ${color}`} style={{ width: `${Math.max(4, score)}%` }} />
      </div>
      <span className="text-xs tabular-nums text-slate-600">{score}%</span>
    </div>
  )
}
