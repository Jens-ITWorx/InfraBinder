type MetricStackSegment = {
  label: string
  value: number
  tone: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'slate'
}

const toneClasses = {
  indigo: 'bg-[#4f46e5]',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-400',
  rose: 'bg-rose-500',
  sky: 'bg-sky-400',
  slate: 'bg-slate-300',
} as const

export function MetricStack({ segments, label, showLegend = true }: { segments: MetricStackSegment[]; label: string; showLegend?: boolean }) {
  const total = Math.max(1, segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0))

  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#e9e7ef]" role="img" aria-label={`${label}: ${segments.map((segment) => `${segment.label} ${segment.value}`).join(', ')}`}>
        {segments.filter((segment) => segment.value > 0).map((segment) => (
          <span key={segment.label} className={`h-full ${toneClasses[segment.tone]}`} style={{ width: `${(segment.value / total) * 100}%` }} />
        ))}
      </div>
      {showLegend ? (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
          {segments.map((segment) => (
            <span key={segment.label} className="inline-flex items-center gap-1.5 text-xs text-[#696878]">
              <span className={`h-1.5 w-1.5 rounded-full ${toneClasses[segment.tone]}`} />
              {segment.label} <strong className="ib-metadata font-semibold text-[#3f3e4d]">{segment.value}</strong>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
