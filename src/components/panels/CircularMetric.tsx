type CircularMetricProps = {
  value: number
  label: string
  detail?: string
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose'
  size?: 'sm' | 'md' | 'lg'
}

const toneColors = {
  indigo: '#4f46e5',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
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
        className={`grid shrink-0 place-items-center rounded-full shadow-[0_6px_18px_rgba(79,70,229,0.12)] ${sizeClasses[size]}`}
        style={{ background: `conic-gradient(${color} ${normalizedValue * 3.6}deg, #e9e7ef 0deg)` }}
      >
        <div className="grid h-full w-full place-items-center rounded-full border border-white/80 bg-white shadow-inner">
          <span className={`font-semibold tracking-[-0.04em] text-[#272832] ${valueClasses[size]}`}>{normalizedValue}%</span>
        </div>
      </div>
      <span className="mt-2 text-xs font-semibold text-[#3f3e4d]">{label}</span>
      {detail ? <span className="mt-0.5 max-w-32 text-xs leading-4 text-[#777587]">{detail}</span> : null}
    </div>
  )
}
