import type { MissingInformationItem } from '../../lib/workspaceTypes'
import type { buildReviewIssues } from '../../lib/lifecycle'
import { DomainMark } from '../../components/domain/DomainMark'
import type { RecordType } from '../../components/domain/domains'

export function MissingInfoCard({ item, onOpenObject }: { item: MissingInformationItem; onOpenObject: () => void }) {
  // Severity is carried by the left edge and its label; the impact sits one click deeper.
  return (
    <article className="ib-gap-card" data-severity={item.severity}>
      <div className="flex items-center gap-2.5">
        <DomainMark type={item.objectType} size="sm" />
        <h3 className="ib-review-name min-w-0 flex-1">{item.objectName}</h3>
        <span className="ib-review-category" data-tone={item.severity === 'critical' ? 'danger' : item.severity === 'important' ? 'warning' : undefined}>{item.severity}</span>
      </div>
      <p className="ib-review-summary">{item.objectType} missing: {item.field}</p>
      <p className="ib-gap-action">{item.suggestedAction}</p>
      <div className="ib-gap-foot">
        <details className="ib-more-details">
          <summary>Why it matters</summary>
          <p className="ib-review-summary mt-1">{item.impact}</p>
        </details>
        <button type="button" className="ib-secondary-button" onClick={onOpenObject}>Open {item.objectType.toLowerCase()}</button>
      </div>
    </article>
  )
}

export function ReviewIssueMini({ item, type, onOpen }: { onOpen: () => void; type?: RecordType; item: ReturnType<typeof buildReviewIssues>[number] }) {
  return (
    <li>
      <button type="button" className="ib-review-link" onClick={onOpen}>
        {type && <DomainMark type={type} size="sm" />}
        <span className="ib-review-name">{item.entityName}</span>
        <span className="ib-review-category" data-tone={item.category === 'overdue' ? 'danger' : undefined} title={item.summary}>{item.category.replaceAll('_', ' ')}</span>
      </button>
    </li>
  )
}

export function MissingInfoTabs({ tabs, active, setActive }: { tabs: string[]; active: string; setActive: (tab: string) => void }) {
  return (
    <div className="-mx-1 flex snap-x gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 shadow-sm sm:mx-0">
      {tabs.map((tab) => (
        <button key={tab} type="button" className="ib-tab shrink-0 snap-start whitespace-nowrap px-3 py-2 text-sm" aria-pressed={active === tab} onClick={() => setActive(tab)}>
          {tab}
        </button>
      ))}
    </div>
  )
}
