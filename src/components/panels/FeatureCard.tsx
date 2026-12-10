import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

type CardTone = 'slate' | 'blue' | 'amber' | 'green' | 'red'
type ActionVariant = 'primary' | 'secondary' | 'warning' | 'danger'

export function FeatureCard({ children, focused = false, className = '' }: { children: ReactNode; focused?: boolean; className?: string }) {
  return (
    <article className={`ib-card ib-card-interactive p-4 ${focused ? 'border-[#777587] ring-2 ring-indigo-100' : ''} ${className}`}>
      {children}
    </article>
  )
}

export function StatCard({ label, value, icon: Icon, tone = 'slate' }: { label: string; value: string | number; icon: LucideIcon; tone?: CardTone }) {
  const colors = {
    slate: 'bg-white text-[#3f3e4d] border-[#dedce8]',
    blue: 'bg-[#f3f5ff] text-[#3046a8] border-[#d9def7]',
    amber: 'bg-[#fff8e8] text-[#8a5700] border-[#f1dfb0]',
    green: 'bg-[#effaf4] text-[#14633e] border-[#cce8d8]',
    red: 'bg-[#fff2f3] text-[#9f263c] border-[#f0ced5]',
  }
  return (
    <div className={`rounded-md border p-3 shadow-[0_1px_1px_rgba(26,27,34,0.025)] ${colors[tone]}`}>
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
    primary: 'border border-[#4338ca] bg-[#4f46e5] text-white hover:bg-[#3525cd]',
    secondary: 'border border-[#d3d0df] bg-white text-[#3f3e4d] hover:border-[#aaa7bd] hover:bg-[#f4f2fd]',
    warning: 'border border-amber-200 bg-white text-amber-800 hover:bg-amber-50',
    danger: 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50',
  }
  return (
    <button type="button" className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-semibold shadow-[0_1px_1px_rgba(26,27,34,0.06)] active:scale-[0.99] ${variants[variant]} ${className}`} onClick={onClick} aria-expanded={ariaExpanded}>
      {children}
    </button>
  )
}

export function InfoTile({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-md border border-[#dedce8] bg-[#f8f6fc] p-3">
      <div className="text-[13px] font-semibold text-[#272832]">{title}</div>
      <p className="mt-1 text-xs leading-5 text-[#696878]">{text}</p>
    </div>
  )
}
