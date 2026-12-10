import type { AuditEvent, ReviewMetadata, ReviewStatus } from '../types'

export type ReviewableEntity = ReviewMetadata & {
  id: string
  workspaceId?: string
  name?: string
  title?: string
  displayName?: string
  updatedAt?: string
  archivedAt?: string
}

export type ReviewStateCategory = 'never_reviewed' | 'due_soon' | 'overdue' | 'recently_changed' | 'current'

export interface ReviewIssue {
  entityId: string
  workspaceId: string
  entityName: string
  category: ReviewStateCategory
  severity: 'critical' | 'important' | 'low'
  summary: string
}

export interface AuditEventInput {
  workspaceId: string
  entityType: string
  entityId: string
  action: AuditEvent['action']
  summary: string
}

const defaultReviewIntervalDays = 90
const dueSoonDays = 14

export function getReviewState(entity: ReviewableEntity, now = new Date().toISOString()) {
  if (entity.archivedAt) return { category: 'current' as const, label: 'Archived', note: 'Archived items are excluded from lifecycle review.' }
  if (!entity.lastReviewedAt) return { category: 'never_reviewed' as const, label: 'Never reviewed', note: 'This documentation has not been reviewed yet.' }

  const reviewedAt = Date.parse(entity.lastReviewedAt)
  const updatedAt = entity.updatedAt ? Date.parse(entity.updatedAt) : 0
  if (updatedAt > reviewedAt) {
    return { category: 'recently_changed' as const, label: 'Review recommended', note: 'Recently updated after the last review.' }
  }

  if (entity.nextReviewAt) {
    const today = Date.parse(now)
    const due = Date.parse(entity.nextReviewAt)
    const daysUntilDue = Math.ceil((due - today) / 86_400_000)
    if (daysUntilDue < 0) return { category: 'overdue' as const, label: 'Review overdue', note: 'Next review date has passed.' }
    if (daysUntilDue <= dueSoonDays) return { category: 'due_soon' as const, label: 'Review due soon', note: 'Review is due soon.' }
  }

  return { category: 'current' as const, label: 'Current', note: 'Documentation is within its review window.' }
}

export function markReviewed<T extends ReviewableEntity>(entity: T, now = new Date().toISOString(), intervalDays = entity.reviewIntervalDays ?? defaultReviewIntervalDays): T {
  return {
    ...entity,
    reviewStatus: 'current' as ReviewStatus,
    lastReviewedAt: now,
    nextReviewAt: addDaysIso(now, intervalDays),
    reviewIntervalDays: intervalDays,
    reviewedBy: entity.reviewedBy ?? 'local user',
    updatedAt: now,
  }
}

export function markNeedsReview<T extends ReviewableEntity>(entity: T, now = new Date().toISOString()): T {
  return {
    ...entity,
    reviewStatus: 'needs_review' as ReviewStatus,
    updatedAt: now,
  }
}

export function setReviewInterval<T extends ReviewableEntity>(entity: T, intervalDays: number, now = new Date().toISOString()): T {
  return {
    ...entity,
    reviewIntervalDays: intervalDays,
    nextReviewAt: entity.lastReviewedAt ? addDaysIso(entity.lastReviewedAt, intervalDays) : addDaysIso(now, intervalDays),
    updatedAt: now,
  }
}

export function clearReviewDate<T extends ReviewableEntity>(entity: T, now = new Date().toISOString()): T {
  const next = { ...entity, reviewStatus: 'unknown' as ReviewStatus, updatedAt: now }
  delete next.lastReviewedAt
  delete next.nextReviewAt
  delete next.reviewedBy
  return next
}

export function buildReviewIssues(entities: ReviewableEntity[], now = new Date().toISOString()): ReviewIssue[] {
  return entities
    .filter((entity) => !entity.archivedAt)
    .map((entity) => {
      const state = getReviewState(entity, now)
      if (state.category === 'current' || state.category === 'due_soon') return null
      return {
        entityId: entity.id,
        workspaceId: entity.workspaceId ?? entity.id,
        entityName: getEntityName(entity),
        category: state.category,
        severity: state.category === 'overdue' ? 'critical' as const : 'important' as const,
        summary: state.note,
      }
    })
    .filter(Boolean) as ReviewIssue[]
}

export function appendAuditEvent(events: AuditEvent[], input: AuditEventInput, now = new Date().toISOString()): AuditEvent[] {
  return [
    {
      id: `audit-${input.workspaceId}-${Date.parse(now) || Date.now()}-${events.length + 1}`,
      workspaceId: input.workspaceId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      timestamp: now,
      actor: 'local user',
      summary: sanitizeAuditSummary(input.summary),
    },
    ...events,
  ]
}

export function filterAuditEventsForWorkspace(events: AuditEvent[], workspaceId: string) {
  return events.filter((event) => event.workspaceId === workspaceId)
}

export function getEntityName(entity: ReviewableEntity) {
  return entity.name ?? entity.title ?? entity.displayName ?? entity.id
}

export function reviewStatusFromState(entity: ReviewableEntity, now = new Date().toISOString()): ReviewStatus {
  if (entity.reviewStatus === 'stale') return 'stale'
  const state = getReviewState(entity, now).category
  if (state === 'overdue') return 'stale'
  if (state === 'never_reviewed') return 'unknown'
  if (state === 'recently_changed' || state === 'due_soon') return 'needs_review'
  return entity.reviewStatus ?? 'current'
}

function addDaysIso(value: string, days: number) {
  const date = new Date(value)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString()
}

function sanitizeAuditSummary(summary: string) {
  return summary.replace(/\b(password|secret|token|api\s*key|apikey|private\s*key)\b/gi, '[redacted]')
}
