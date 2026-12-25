import type { AuditEvent } from '../types'

export type ReportSeverity = 'ok' | 'info' | 'warning' | 'critical'

export interface WorkspaceHealthSection {
  id: 'documentation' | 'review' | 'backup' | 'renewals' | 'network' | 'capture' | 'integrity' | 'attachments'
  label: string
  severity: ReportSeverity
  /** Number of open findings behind this section; the single count every surface shows. */
  count: number
  score: number
  summary: string
  recommendedAction: string
}

export interface WorkspaceHealthReport {
  workspaceId: string
  workspaceName: string
  generatedAt: string
  score: number
  sections: WorkspaceHealthSection[]
  topActions: string[]
}

export interface AssetLifecycleReport {
  workspaceId: string
  generatedAt: string
  counts: {
    replaceSoon: number
    warrantyExpired: number
    missingSerial: number
    unassigned: number
    inRepair: number
    retired: number
    unknownOwner: number
  }
  items: AssetLifecycleItem[]
}

export interface AssetLifecycleItem {
  id: string
  workspaceId: string
  assetName: string
  reason: 'replace soon' | 'warranty expired' | 'missing serial' | 'unassigned' | 'in repair' | 'retired' | 'unknown owner'
  impact: string
  recommendedAction: string
}

export interface SecurityExposureReport {
  workspaceId: string
  generatedAt: string
  note: string
  counts: Record<SecurityExposureItem['category'], number>
  items: SecurityExposureItem[]
}

export interface SecurityExposureItem {
  id: string
  workspaceId: string
  category: 'public-facing tag' | 'security-sensitive tag' | 'firewall' | 'internet line' | 'vpn service' | 'ssid' | 'known issue' | 'missing access documentation'
  objectType: string
  objectName: string
  summary: string
  recommendedAction: string
}

export interface AuditActivityReport {
  workspaceId: string
  generatedAt: string
  totalEvents: number
  byAction: Partial<Record<AuditEvent['action'], number>>
  recentEvents: AuditEvent[]
}
