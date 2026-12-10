import { MetricStack } from './MetricStack'

type InsightSegment = {
  label: string
  value: number
  tone: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'slate'
}

type CollectionInsightsProps = {
  /** Retained for callers that also use the score in their own summaries. */
  score?: number
  scoreLabel: string
  detail: string
  totalLabel: string
  totalValue: number
  segments: InsightSegment[]
  secondaryLabel: string
  secondaryValue: string | number
}

export function CollectionInsights({ scoreLabel, detail, totalLabel, totalValue, segments, secondaryLabel, secondaryValue }: CollectionInsightsProps) {
  return (
    <section className="mb-4 flex flex-col gap-3 rounded-lg border border-[#e4e2eb] bg-white px-4 py-3 sm:flex-row sm:items-center" aria-label={`${scoreLabel} insights`}>
      <div className="shrink-0 sm:min-w-44">
        <strong className="block text-sm text-[#272832]">{scoreLabel}</strong>
        <span className="mt-0.5 block text-xs text-[#777587]">{detail}</span>
      </div>
      <div className="min-w-0 flex-1"><MetricStack label={`${totalLabel} distribution`} segments={segments} /></div>
      <div className="flex shrink-0 gap-5 text-xs text-[#696878] sm:text-right">
        <span><strong className="mr-1 text-sm text-[#272832]">{totalValue}</strong>{totalLabel.toLowerCase()}</span>
        <span><strong className="mr-1 text-sm text-[#272832]">{secondaryValue}</strong>{secondaryLabel.toLowerCase()}</span>
      </div>
    </section>
  )
}
