import {
  clearReviewDate,
  getEntityName,
  markNeedsReview,
  markReviewed,
  setReviewInterval,
  type AuditEventInput,
  type ReviewableEntity,
} from '../../lib/lifecycle'
import type { EntityCollection, LocalFirstData } from '../../types/dataContracts'
import type { LifecycleHandlers } from '../../types/viewContracts'

type LifecycleActionOptions = {
  state: LocalFirstData
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  setTransientStatus: (status: string, timeout?: number) => void
}

export function buildLifecycleHandlers({
  state,
  persistWithAudit,
  setTransientStatus,
}: LifecycleActionOptions) {
  const auditWorkspaceId = (item: ReviewableEntity) => item.workspaceId ?? item.id

  const applyReviewChange = <T extends ReviewableEntity>(
    collection: EntityCollection,
    entityType: string,
    item: T,
    nextItem: T,
    summary: string,
  ) => {
    const current = state[collection] as unknown as T[]
    const next = { ...state, [collection]: current.map((candidate) => candidate.id === item.id ? nextItem : candidate) } as LocalFirstData
    persistWithAudit(next, {
      workspaceId: auditWorkspaceId(item),
      entityType,
      entityId: item.id,
      action: 'review',
      summary,
    }, 'Review metadata saved locally')
  }

  return <T extends ReviewableEntity>(collection: EntityCollection, entityType: string): LifecycleHandlers<T> => ({
    onMarkReviewed: (item) => {
      applyReviewChange(collection, entityType, item, markReviewed(item), `${entityType} ${getEntityName(item)} marked as reviewed`)
    },
    onMarkNeedsReview: (item) => {
      applyReviewChange(collection, entityType, item, markNeedsReview(item), `${entityType} ${getEntityName(item)} marked as needs review`)
    },
    onSetReviewInterval: (item) => {
      const raw = window.prompt('Review interval in days', String(item.reviewIntervalDays ?? 90))
      if (raw === null) return
      const intervalDays = Number.parseInt(raw, 10)
      if (!Number.isFinite(intervalDays) || intervalDays < 1) {
        setTransientStatus('Review interval must be a positive number', 2200)
        return
      }
      applyReviewChange(collection, entityType, item, setReviewInterval(item, intervalDays), `${entityType} ${getEntityName(item)} review interval set to ${intervalDays} days`)
    },
    onClearReviewDate: (item) => {
      applyReviewChange(collection, entityType, item, clearReviewDate(item), `${entityType} ${getEntityName(item)} review date cleared`)
    },
  })
}
