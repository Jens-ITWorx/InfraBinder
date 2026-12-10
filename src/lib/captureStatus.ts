import type { CaptureStatus } from '../types'

export const captureTriageColumns = [
  { id: 'inbox', title: 'Inbox', description: 'New raw notes that still need a quick read.' },
  { id: 'triaged', title: 'Needs linking', description: 'Reviewed notes that need object links or context.' },
  { id: 'ready_to_convert', title: 'Ready to convert', description: 'Structured enough to turn into documentation.' },
  { id: 'waiting', title: 'Waiting', description: 'Paused while more information or evidence is gathered.' },
  { id: 'processed', title: 'Processed', description: 'Converted, attached or intentionally completed.' },
  { id: 'dismissed', title: 'Dismissed', description: 'Kept for traceability but out of active work.' },
] satisfies Array<{ id: CaptureStatus; title: string; description: string }>

const activeCaptureStatuses = new Set<CaptureStatus>(['inbox', 'triaged', 'waiting', 'ready_to_convert'])

export function normalizeCaptureStatus(status: unknown): CaptureStatus {
  return captureTriageColumns.some((column) => column.id === status) ? status as CaptureStatus : 'inbox'
}

export function isActiveCaptureStatus(status: CaptureStatus) {
  return activeCaptureStatuses.has(status)
}
