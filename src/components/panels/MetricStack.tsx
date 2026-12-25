import { useCrosshair } from './useCrosshair'

type MetricStackSegment = {
  label: string
  value: number
  tone: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'slate'
}

const toneClasses = {
  indigo: 'bg-indigo-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-400',
  rose: 'bg-rose-500',
  sky: 'bg-sky-400',
  slate: 'bg-slate-300',
} as const

export function MetricStack({ segments, label, showLegend = true }: { segments: MetricStackSegment[]; label: string; showLegend?: boolean }) {
  const sum = segments.reduce((total, segment) => total + Math.max(0, segment.value), 0)
  const total = Math.max(1, sum)
  const { x, handlers } = useCrosshair()
  // The segment under the crosshair, found from the cumulative shares.
  let start = 0
  const visible = segments.filter((segment) => segment.value > 0).map((segment) => {
    const share = (segment.value / total) * 100
    const range = { segment, from: start, to: start + share }
    start += share
    return range
  })
  const hovered = x === null ? null : visible.find((range) => x >= range.from && x <= range.to) ?? null

  return (
    <div>
      <div className="ib-crosshair-chart py-1" {...handlers}>
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${label}: ${segments.map((segment) => `${segment.label} ${segment.value}`).join(', ')}`}>
          {visible.map(({ segment }) => (
            <span key={segment.label} className={`h-full ${toneClasses[segment.tone]}`} data-dimmed={hovered ? hovered.segment !== segment : undefined} style={{ width: `${(segment.value / total) * 100}%` }} />
          ))}
        </div>
        {x !== null && hovered && (
          <span className="ib-crosshair-line" style={{ left: `${x}%` }} aria-hidden="true">
            <span className="ib-crosshair-readout">{hovered.segment.label} · {hovered.segment.value} of {sum}</span>
          </span>
        )}
      </div>
      {showLegend ? (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
          {segments.map((segment) => (
            <span key={segment.label} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <span className={`h-1.5 w-1.5 rounded-full ${toneClasses[segment.tone]}`} />
              {segment.label} <strong className="ib-metadata font-semibold text-slate-800">{segment.value}</strong>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
