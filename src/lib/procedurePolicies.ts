import type { Procedure } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { getReviewState, type ReviewStateCategory } from './lifecycle'
import { byWorkspace } from './workspaceSelectors'

export type ProcedureReviewPolicyId = 'critical-operations' | 'operational-maintenance' | 'network-runbooks' | 'support-runbooks' | 'standard'

export interface ProcedureReviewPolicy {
  id: ProcedureReviewPolicyId
  label: string
  intervalDays: number
  rationale: string
}

export type ProcedureReviewQueueItem = {
  procedureId: string
  title: string
  procedureCategory: string
  policyId: ProcedureReviewPolicyId
  policyLabel: string
  effectiveIntervalDays: number
  effectiveNextReviewAt?: string
  category: ReviewStateCategory
  severity: 'critical' | 'important' | 'low'
  summary: string
}

const policies: ProcedureReviewPolicy[] = [
  {
    id: 'critical-operations',
    label: 'Critical operations',
    intervalDays: 30,
    rationale: 'Backup, restore, emergency and security-sensitive procedures should be rechecked frequently.',
  },
  {
    id: 'operational-maintenance',
    label: 'Operational maintenance',
    intervalDays: 60,
    rationale: 'Recurring maintenance procedures age faster than static handover notes.',
  },
  {
    id: 'network-runbooks',
    label: 'Network runbooks',
    intervalDays: 60,
    rationale: 'Network troubleshooting and connectivity procedures should stay aligned with current topology.',
  },
  {
    id: 'support-runbooks',
    label: 'Support runbooks',
    intervalDays: 90,
    rationale: 'General support runbooks should be reviewed on a regular service documentation cadence.',
  },
  {
    id: 'standard',
    label: 'Standard procedures',
    intervalDays: 120,
    rationale: 'Low-volatility procedures can use a slower review rhythm.',
  },
]

export function procedureReviewPolicyFor(procedure: Procedure): ProcedureReviewPolicy {
  const text = `${procedure.category} ${procedure.title} ${procedure.purpose} ${procedure.whenToUse}`.toLowerCase()
  if (/\b(critical|backup|restore|emergency|security|firewall|identity|mfa|retention)\b/.test(text)) return policy('critical-operations')
  if (/\b(maintenance|daily|weekly|monthly|patch|update|health\s*check)\b/.test(text)) return policy('operational-maintenance')
  if (/\b(network|wifi|vpn|vlan|subnet|switch|dhcp|dns|connectivity)\b/.test(text)) return policy('network-runbooks')
  if (/\b(support|troubleshoot|diagnosis|diagnostic|helpdesk)\b/.test(text)) return policy('support-runbooks')
  return policy('standard')
}

export function buildProcedureReviewQueue(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): ProcedureReviewQueueItem[] {
  return activeWorkspaceProcedures(data, workspaceId)
    .map((procedure) => {
      const policy = procedureReviewPolicyFor(procedure)
      const effectiveIntervalDays = Math.min(policy.intervalDays, procedure.reviewIntervalDays ?? policy.intervalDays)
      const effectiveNextReviewAt = procedure.lastReviewedAt ? addDaysIso(procedure.lastReviewedAt, effectiveIntervalDays) : procedure.nextReviewAt
      const state = getReviewState({
        ...procedure,
        reviewIntervalDays: effectiveIntervalDays,
        nextReviewAt: effectiveNextReviewAt,
      }, now)
      return {
        procedureId: procedure.id,
        title: procedure.title,
        procedureCategory: procedure.category,
        policyId: policy.id,
        policyLabel: policy.label,
        effectiveIntervalDays,
        effectiveNextReviewAt,
        category: state.category,
        severity: severityForState(state.category, policy),
        summary: state.note,
      }
    })
    .sort((a, b) => queueRank(a) - queueRank(b) || a.title.localeCompare(b.title))
}

export function summarizeProcedureReviewPolicies(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()) {
  const procedures = activeWorkspaceProcedures(data, workspaceId)
  const queue = buildProcedureReviewQueue(data, workspaceId, now)
  return {
    totalProcedures: procedures.length,
    queue,
    overdueCount: queue.filter((item) => item.category === 'overdue').length,
    needsReviewCount: queue.filter((item) => item.category === 'overdue' || item.category === 'never_reviewed' || item.category === 'recently_changed' || item.category === 'due_soon').length,
    byPolicy: policies.map((item) => ({
      policyId: item.id,
      policyLabel: item.label,
      intervalDays: item.intervalDays,
      rationale: item.rationale,
      count: procedures.filter((procedure) => procedureReviewPolicyFor(procedure).id === item.id).length,
      queuedCount: queue.filter((queueItem) => queueItem.policyId === item.id && queueItem.category !== 'current').length,
    })).filter((item) => item.count > 0),
  }
}

export function buildProcedureReviewPolicyMarkdown(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()) {
  const summary = summarizeProcedureReviewPolicies(data, workspaceId, now)
  const procedures = activeWorkspaceProcedures(data, workspaceId)
  const policyLines = summary.byPolicy.map((item) => `- ${item.policyLabel}: ${item.intervalDays} days - ${item.count} procedures (${item.queuedCount} queued)`).join('\n') || '- No procedure policies in scope.'
  const queueLines = summary.queue
    .filter((item) => item.category !== 'current')
    .map((item) => `- [${item.severity}] ${item.title}: ${item.category.replaceAll('_', ' ')} via ${item.policyLabel}; next review ${item.effectiveNextReviewAt ?? 'not scheduled'}`)
    .join('\n') || '- No procedures need review.'
  const procedureLines = procedures.map((procedure) => {
    const policy = procedureReviewPolicyFor(procedure)
    const queueItem = summary.queue.find((item) => item.procedureId === procedure.id)
    return `## ${procedure.title}\n- Category: ${procedure.category}\n- Policy: ${policy.label}\n- Review interval: ${queueItem?.effectiveIntervalDays ?? policy.intervalDays} days\n- Review state: ${(queueItem?.category ?? 'current').replaceAll('_', ' ')}\n- Last reviewed: ${procedure.lastReviewedAt || 'Never'}\n- Next review due: ${queueItem?.effectiveNextReviewAt ?? procedure.nextReviewAt ?? 'Not scheduled'}`
  }).join('\n\n') || '- No procedures documented.'

  return [
    '## Procedure Review Policies',
    '',
    `Generated at: ${now}`,
    `Procedures in scope: ${summary.totalProcedures}`,
    `Policy queue: ${summary.needsReviewCount} items`,
    '',
    '### Policies',
    policyLines,
    '',
    '### Policy queue',
    queueLines,
    '',
    '### Procedure review state',
    procedureLines,
  ].join('\n')
}

export function procedureReviewPolicies() {
  return [...policies]
}

function activeWorkspaceProcedures(data: LocalFirstData, workspaceId: string) {
  return byWorkspace(data.procedures, workspaceId).filter((procedure) => !procedure.archivedAt)
}

function policy(id: ProcedureReviewPolicyId) {
  return policies.find((item) => item.id === id) ?? policies[policies.length - 1]
}

function addDaysIso(value: string, days: number) {
  const date = new Date(value)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString()
}

function severityForState(category: ReviewStateCategory, policyItem: ProcedureReviewPolicy): ProcedureReviewQueueItem['severity'] {
  if (category === 'overdue') return 'critical'
  if (policyItem.id === 'critical-operations' && (category === 'never_reviewed' || category === 'recently_changed' || category === 'due_soon')) return 'critical'
  if (category === 'never_reviewed' || category === 'recently_changed' || category === 'due_soon') return 'important'
  return 'low'
}

function queueRank(item: ProcedureReviewQueueItem) {
  const categoryRank: Record<ReviewStateCategory, number> = {
    overdue: 0,
    never_reviewed: 1,
    recently_changed: 2,
    due_soon: 3,
    current: 4,
  }
  return categoryRank[item.category] * 10 + (item.policyId === 'critical-operations' ? 0 : 1)
}
