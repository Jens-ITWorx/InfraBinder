import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { BrowserStorageEstimate } from '../../lib/dataSafety'
import type { AppSettings } from '../../lib/settings'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { buildDataSafetyReportMarkdown } from '../../lib/dataSafety'
import { buildQaEvidenceMarkdown } from '../../lib/platformReadiness'
import {
  buildAssetLifecycleReportMarkdown,
  buildAuditActivityReportMarkdown,
  buildSecurityExposureReportMarkdown,
  buildWorkspaceHealthReportMarkdown,
} from '../../lib/reports'

export function buildSettingsReportActions({
  workspace,
  data,
  settings,
  storageEstimate,
  onExport,
  onQaEvidenceGenerated,
  showStatus,
}: {
  workspace: Workspace
  data: LocalFirstData
  settings: AppSettings
  storageEstimate: BrowserStorageEstimate | null
  onExport: (summary: string, workspaceId?: string) => void
  onQaEvidenceGenerated: () => void
  showStatus: (message: string) => void
}) {
  return {
    downloadDataSafetyReport: () => {
      const filename = `InfraBinder-Data-Safety-Report-${safeFilename(workspace.name)}.md`
      downloadTextFile(filename, buildDataSafetyReportMarkdown(data, settings, storageEstimate), 'text/markdown;charset=utf-8')
      onExport(`Data Safety Report generated from Settings: ${filename}`, workspace.id)
      showStatus('Data Safety Report downloaded')
    },
    downloadQaEvidenceReport: () => {
      const filename = `InfraBinder-QA-Evidence-${safeFilename(workspace.name)}.md`
      downloadTextFile(filename, buildQaEvidenceMarkdown(data, settings, new Date().toISOString(), storageEstimate), 'text/markdown;charset=utf-8')
      onExport(`QA Evidence Report generated from Settings: ${filename}`, workspace.id)
      onQaEvidenceGenerated()
      showStatus('QA Evidence Report downloaded')
    },
    downloadWorkspaceHealthReport: () => {
      const filename = `InfraBinder-Workspace-Health-Report-${safeFilename(workspace.name)}.md`
      downloadTextFile(filename, buildWorkspaceHealthReportMarkdown(data, workspace.id, settings, new Date().toISOString(), storageEstimate), 'text/markdown;charset=utf-8')
      onExport(`Workspace Health Report generated from Settings: ${filename}`, workspace.id)
      showStatus('Workspace Health Report downloaded')
    },
    downloadAssetLifecycleReport: () => {
      const filename = `InfraBinder-Asset-Lifecycle-Report-${safeFilename(workspace.name)}.md`
      downloadTextFile(filename, buildAssetLifecycleReportMarkdown(data, workspace.id), 'text/markdown;charset=utf-8')
      onExport(`Asset Lifecycle Report generated from Settings: ${filename}`, workspace.id)
      showStatus('Asset Lifecycle Report downloaded')
    },
    downloadExposureReport: () => {
      const filename = `InfraBinder-Exposure-Documentation-Report-${safeFilename(workspace.name)}.md`
      downloadTextFile(filename, buildSecurityExposureReportMarkdown(data, workspace.id), 'text/markdown;charset=utf-8')
      onExport(`Security Exposure Documentation Report generated from Settings: ${filename}`, workspace.id)
      showStatus('Exposure Documentation Report downloaded')
    },
    downloadAuditActivityReport: () => {
      const filename = `InfraBinder-Audit-Activity-Report-${safeFilename(workspace.name)}.md`
      downloadTextFile(filename, buildAuditActivityReportMarkdown(data, workspace.id), 'text/markdown;charset=utf-8')
      onExport(`Audit Activity Report generated from Settings: ${filename}`, workspace.id)
      showStatus('Audit Activity Report downloaded')
    },
  }
}
