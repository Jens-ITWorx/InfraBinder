import type { ReactNode } from 'react'
import { ProjectTopology } from '../illustrations/ProjectTopology'

export function EmptyState({ text, title, action }: { text: string; title?: string; action?: ReactNode }) {
  return (
    <div className="ib-empty-state text-sm">
      <div>
        <ProjectTopology compact variant="empty" className="mx-auto mb-3" />
        {title && <div className="text-sm font-semibold text-[#272832]">{title}</div>}
        <p className={`mx-auto max-w-md leading-6 ${title ? 'mt-1' : ''}`}>{text}</p>
        {action && <div className="mt-4 flex justify-center">{action}</div>}
      </div>
    </div>
  )
}
