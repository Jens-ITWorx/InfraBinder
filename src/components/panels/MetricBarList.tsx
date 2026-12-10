type MetricBarItem = {
  label: string
  value: number
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky'
}

const toneClasses = {
  indigo: 'bg-[#4f46e5]',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  sky: 'bg-sky-500',
} as const

export function MetricBarList({ items, compact = false }: { items: MetricBarItem[]; compact?: boolean }) {
  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      {items.map((item) => {
        const value = Math.min(100, Math.max(0, Math.round(item.value)))
        return (
          <div key={item.label}>
            <div className="mb-1 flex items-center justify-between gap-3 text-xs">
              <span className="truncate font-medium text-[#4a4958]">{item.label}</span>
              <span className="ib-metadata shrink-0 text-xs font-semibold text-[#696878]">{value}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#e9e7ef]" role="progressbar" aria-label={item.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
              <div className={`h-full rounded-full ${toneClasses[item.tone ?? 'indigo']}`} style={{ width: `${value}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
