import type { ReactNode } from 'react'

export function EmptyState({ text, title, action }: { text: string; title?: string; action?: ReactNode }) {
  return (
    <div className="ib-empty-state text-sm">
      <div>
        {title && <div className="text-sm font-semibold text-slate-900">{title}</div>}
        <p className={`mx-auto max-w-md leading-6 ${title ? 'mt-1' : ''}`}>{text}</p>
        {action && <div className="mt-4 flex justify-center">{action}</div>}
      </div>
    </div>
  )
}
