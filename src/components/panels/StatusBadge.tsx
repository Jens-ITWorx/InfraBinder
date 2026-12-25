import type { ReactNode } from 'react'
import type { Domain } from '../domain/domains'

/** Status tones carry meaning (green in order, amber warning, red failure); a domain names what a linked record is. */
export type BadgeTone = 'slate' | 'blue' | 'green' | 'amber' | 'red' | 'indigo' | Exclude<Domain, 'core'>

const statusTones: Record<string, string> = {
  slate: 'border-slate-200 bg-slate-50 text-slate-600',
  blue: 'border-slate-200 bg-slate-50 text-slate-700',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  red: 'border-rose-200 bg-rose-50 text-rose-700',
  indigo: 'border-slate-200 bg-slate-50 text-slate-700',
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: BadgeTone }) {
  const domain = statusTones[tone] ? undefined : tone
  return <span data-domain={domain} className={`ib-metadata inline-flex max-w-full items-center rounded-sm border px-1.5 py-0.5 text-left text-[11px] font-normal leading-4 tracking-[0.02em] whitespace-normal break-words ${domain ? 'ib-badge-domain' : statusTones[tone]}`}>{children}</span>
}
