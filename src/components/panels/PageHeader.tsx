import { useContext, type ReactNode } from 'react'
import { PageIdentity } from '../domain/domains'
import { InfoHint } from './InfoHint'

/**
 * The page's title plate: a display title over a light streak in the page's
 * colour (the shell sets --ib-domain), with the page's actions on the right.
 */
export function PageHeader({ title, description, action, eyebrow }: { title: string; description: string; action?: ReactNode; eyebrow?: string }) {
  const identity = useContext(PageIdentity)
  const Glyph = identity?.icon
  return (
    <header className="ib-page-header">
      <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="min-w-0">
          {eyebrow ? <div className="ib-kicker mb-1">{eyebrow}</div> : null}
          <div className="flex min-w-0 items-center gap-1.5">
            {Glyph ? <Glyph size={20} strokeWidth={1.5} className="ib-page-glyph" aria-hidden="true" /> : null}
            <h1 className="ib-page-title min-w-0">{title}</h1>
            {description ? <InfoHint text={description} label={`About ${title}`} /> : null}
          </div>
        </div>
        {action ? <div className="min-w-0 md:shrink-0">{action}</div> : null}
      </div>
    </header>
  )
}
