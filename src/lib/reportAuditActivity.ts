import type { LocalFirstData } from '../types/dataContracts'
import type { AuditActivityReport } from './reportTypes'

export function buildAuditActivityReport(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): AuditActivityReport {
  const recentEvents = data.auditEvents
    .filter((event) => event.workspaceId === workspaceId)
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
  return {
    workspaceId,
    generatedAt: now,
    totalEvents: recentEvents.length,
    byAction: recentEvents.reduce<AuditActivityReport['byAction']>((counts, event) => {
      counts[event.action] = (counts[event.action] ?? 0) + 1
      return counts
    }, {}),
    recentEvents: recentEvents.slice(0, 50),
  }
}
