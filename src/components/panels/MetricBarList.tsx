import { useCrosshair } from './useCrosshair'

type MetricBarItem = {
  label: string
  value: number
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky'
}

const toneClasses = {
  indigo: 'bg-indigo-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  sky: 'bg-sky-500',
} as const

/**
 * Percentage bars on one shared 0–100 scale. Hovering draws a vertical crosshair
 * with its scale value, so bars can be compared against the same mark.
 */
export function MetricBarList({ items, compact = false }: { items: MetricBarItem[]; compact?: boolean }) {
  const { x, handlers } = useCrosshair()
  return (
    <div className={`ib-crosshair-chart ${compact ? 'space-y-2.5' : 'space-y-3'}`} {...handlers}>
      {items.map((item) => {
        const value = Math.min(100, Math.max(0, Math.round(item.value)))
        const reached = x !== null && value >= x
        return (
          <div key={item.label} data-reached={x === null ? undefined : reached}>
            <div className="mb-1 flex items-center justify-between gap-3 text-xs">
              <span className="truncate font-medium text-slate-700">{item.label}</span>
              <span className="ib-metadata shrink-0 text-xs font-semibold text-slate-600">{value}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={item.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
              <div className={`h-full rounded-full ${toneClasses[item.tone ?? 'indigo']}`} style={{ width: `${value}%` }} />
            </div>
          </div>
        )
      })}
      {x !== null && (
        <span className="ib-crosshair-line" style={{ left: `${x}%` }} aria-hidden="true">
          <span className="ib-crosshair-readout">{Math.round(x)}%</span>
        </span>
      )}
    </div>
  )
}
