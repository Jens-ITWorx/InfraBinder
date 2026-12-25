import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

type CardTone = 'slate' | 'blue' | 'amber' | 'green' | 'red'
type ActionVariant = 'primary' | 'secondary' | 'warning' | 'danger'

export function FeatureCard({ children, focused = false, className = '' }: { children: ReactNode; focused?: boolean; className?: string }) {
  return (
    <article className={`ib-card ib-card-interactive p-4 ${focused ? 'border-slate-500 ring-2 ring-indigo-100' : ''} ${className}`}>
      {children}
    </article>
  )
}

export function StatCard({ label, value, icon: Icon, tone = 'slate' }: { label: string; value: string | number; icon: LucideIcon; tone?: CardTone }) {
  const colors = {
    slate: 'bg-white text-slate-800 border-slate-200',
    blue: 'bg-slate-50 text-indigo-600 border-indigo-100',
    amber: 'bg-amber-50 text-amber-800 border-amber-300',
    green: 'bg-slate-50 text-emerald-900 border-emerald-200',
    red: 'bg-slate-50 text-rose-700 border-rose-200',
  }
  return (
    <div className={`rounded-md border p-3 ${colors[tone]}`}>
      <div className="flex items-center justify-between">
        <div className="ib-metadata text-xs font-medium uppercase tracking-[0.06em] opacity-80">{label}</div>
        <span className="grid h-7 w-7 place-items-center rounded-md border border-current/10 bg-white/60"><Icon size={15} /></span>
      </div>
      <div className="mt-2 text-xl font-semibold tracking-[-0.03em] sm:text-2xl">{value}</div>
    </div>
  )
}

export function ActionButton({
  children,
  onClick,
  variant = 'secondary',
  className = '',
  ariaExpanded,
}: {
  children: ReactNode
  onClick: () => void
  variant?: ActionVariant
  className?: string
  ariaExpanded?: boolean
}) {
  const variants = {
    primary: 'border border-indigo-500 bg-indigo-500 text-white hover:bg-indigo-600',
    secondary: 'border border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50',
    warning: 'border border-amber-200 bg-white text-amber-800 hover:bg-amber-50',
    danger: 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50',
  }
  return (
    <button type="button" className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-semibold active:scale-[0.99] ${variants[variant]} ${className}`} onClick={onClick} aria-expanded={ariaExpanded}>
      {children}
    </button>
  )
}

export function InfoTile({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="text-[13px] font-semibold text-slate-900">{title}</div>
      <p className="mt-1 text-xs leading-5 text-slate-600">{text}</p>
    </div>
  )
}
