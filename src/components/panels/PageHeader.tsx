import type { ReactNode } from 'react'

export function PageHeader({ title, description, action, eyebrow, visual }: { title: string; description: string; action?: ReactNode; eyebrow?: string; visual?: ReactNode }) {
  return (
    <header className={`ib-page-header ${visual ? 'ib-page-header-visual' : ''}`}>
      <div className={`relative z-10 flex flex-col justify-between gap-4 ${visual ? 'items-start' : 'md:flex-row md:items-center'}`}>
        <div className="min-w-0">
          {eyebrow ? <div className="ib-kicker mb-1">{eyebrow}</div> : null}
          <h1 className="break-words text-[1.75rem] font-[680] tracking-[-0.045em] text-[#171820] sm:text-[2rem]">{title}</h1>
          <p className="mt-2 max-w-3xl text-[13px] leading-[1.6] text-[#696878]">{description}</p>
        </div>
        {action ? <div className="min-w-0 md:shrink-0">{action}</div> : null}
      </div>
      {visual ? <div className="ib-page-header-art">{visual}</div> : null}
    </header>
  )
}
