import type { ReactNode } from 'react'

export type BadgeTone = 'slate' | 'blue' | 'green' | 'amber' | 'red' | 'indigo'

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: BadgeTone }) {
  const colors = {
    slate: 'border-slate-200 bg-slate-50 text-slate-600',
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    red: 'border-rose-200 bg-rose-50 text-rose-700',
    indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  }
  return <span className={`ib-metadata inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-left text-xs font-semibold leading-4 tracking-[0.025em] whitespace-normal break-words ${colors[tone]}`}>{children}</span>
}
