type CircularMetricProps = {
  value: number
  label: string
  detail?: string
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose'
  size?: 'sm' | 'md' | 'lg'
}

const toneColors = {
  indigo: 'var(--ib-primary)',
  emerald: 'var(--ib-signal)',
  amber: 'var(--ib-warning)',
  rose: 'var(--ib-danger)',
} as const

const sizeClasses = {
  sm: 'h-16 w-16 p-[5px]',
  md: 'h-24 w-24 p-[7px]',
  lg: 'h-32 w-32 p-[9px]',
} as const

const valueClasses = {
  sm: 'text-base',
  md: 'text-xl',
  lg: 'text-3xl',
} as const

export function CircularMetric({ value, label, detail, tone = 'indigo', size = 'md' }: CircularMetricProps) {
  const normalizedValue = Math.min(100, Math.max(0, Math.round(value)))
  const color = toneColors[tone]

  return (
    <div className="inline-flex flex-col items-center text-center" role="img" aria-label={`${label}: ${normalizedValue}%${detail ? `, ${detail}` : ''}`}>
      <div
        className={`ib-dial grid shrink-0 place-items-center rounded-full ${sizeClasses[size]}`}
        style={{ background: `conic-gradient(${color} ${normalizedValue * 3.6}deg, var(--ib-surface-raised) 0deg)` }}
        title={detail ? `${label}: ${normalizedValue}% · ${detail}` : `${label}: ${normalizedValue}%`}
      >
        {/* Radial crosshair: on hover a hairline marks exactly where the value ends. */}
        <span className="ib-dial-needle" style={{ transform: `rotate(${normalizedValue * 3.6}deg)` }} aria-hidden="true" />
        <div className="grid h-full w-full place-items-center rounded-full bg-white">
          <span className={`font-semibold tracking-[-0.04em] text-slate-900 ${valueClasses[size]}`}>{normalizedValue}%</span>
        </div>
      </div>
      <span className="mt-2 text-xs font-semibold text-slate-800">{label}</span>
      {detail ? <span className="mt-0.5 max-w-32 text-xs leading-4 text-slate-500">{detail}</span> : null}
    </div>
  )
}
