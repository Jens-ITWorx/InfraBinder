import { useState } from 'react'
import type { Template, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { byWorkspace } from '../../lib/workspaceSelectors'
import { buildDocumentationPack, hydrateDocumentationPackAttachmentFiles } from '../../lib/documentationPackBuilder'
import { defaultIncludeSettings } from '../../lib/documentationPackSections'
import type { DocumentationPackType } from '../../lib/documentationPackTypes'
import { createPackExportRecord } from '../../lib/documents'
import { applyDocumentationPackTemplate } from '../../lib/templates'
import { downloadBlobFile, safeFilename } from '../../lib/browserFiles'

export const packBuilderTypes: { value: DocumentationPackType; label: string; description: string }[] = [
  { value: 'full-workspace', label: 'Full workspace documentation pack', description: 'Complete customer handover with Markdown files and JSON backup.' },
  { value: 'site-handover', label: 'Site handover pack', description: 'Only assets, services, procedures and issues linked to one site.' },
  { value: 'service-runbook', label: 'Service runbook pack', description: 'Operational documentation for one service and its relations.' },
  { value: 'missing-information', label: 'Missing information pack', description: 'Focused follow-up list for documentation gaps.' },
]

export function usePackBuilderWorkflow({
  workspace,
  data,
  templates,
  initialTemplateId = '',
  onExport,
  onSavePackRecord,
}: {
  workspace: Workspace
  data: LocalFirstData
  templates: Template[]
  initialTemplateId?: string
  onExport: (summary: string) => void
  onSavePackRecord: (pack: ReturnType<typeof buildDocumentationPack>, options: Parameters<typeof createPackExportRecord>[2], title: string, templateId?: string) => void
}) {
  const [packType, setPackTypeState] = useState<DocumentationPackType>('full-workspace')
  const [siteId, setSiteIdState] = useState('')
  const [serviceId, setServiceIdState] = useState('')
  const [templateId, setTemplateIdState] = useState(initialTemplateId)
  const [previewFileName, setPreviewFileName] = useState('')
  const [downloadStatus, setDownloadStatus] = useState('')

  const workspaceSites = byWorkspace(data.sites, workspace.id)
  const workspaceServices = byWorkspace(data.services, workspace.id)
  const effectiveSiteId = workspaceSites.some((site) => site.id === siteId) ? siteId : workspaceSites[0]?.id
  const effectiveServiceId = workspaceServices.some((service) => service.id === serviceId) ? serviceId : workspaceServices[0]?.id
  const selectedPackType = packBuilderTypes.find((item) => item.value === packType) ?? packBuilderTypes[0]
  const packTemplates = templates.filter((template) => template.templateType === 'documentation_pack' && !template.archivedAt)
  const selectedTemplate = packTemplates.find((template) => template.id === templateId)
  const appliedTemplate = applyDocumentationPackTemplate(selectedTemplate, defaultIncludeSettings())
  const packOptions = {
    workspaceId: workspace.id,
    packType,
    siteId: effectiveSiteId,
    serviceId: effectiveServiceId,
    templateId: appliedTemplate.templateId,
    includeSettings: appliedTemplate.settings,
  }
  const pack = buildDocumentationPack(data, { ...packOptions })
  const previewFile = pack.files.find((file) => file.name === previewFileName) ?? pack.files[0]
  const zipFilename = `${safeFilename(workspace.name)}-${safeFilename(packType)}.zip`
  const workspaceStats = { files: pack.includedCount, ...pack.counts }

  const resetPreviewStatus = () => {
    setPreviewFileName('')
    setDownloadStatus('')
  }

  const downloadZip = async () => {
    try {
      const { buildDocumentationPackZip } = await import('../../lib/documentationPackZip')
      const hydratedPack = await hydrateDocumentationPackAttachmentFiles(pack)
      const zipBytes = buildDocumentationPackZip(hydratedPack)
      const zipBuffer = zipBytes.buffer.slice(zipBytes.byteOffset, zipBytes.byteOffset + zipBytes.byteLength) as ArrayBuffer
      downloadBlobFile(zipFilename, new Blob([zipBuffer], { type: 'application/zip' }))
      setDownloadStatus(`ZIP downloaded: ${zipFilename}`)
      onExport(`Documentation ZIP export generated: ${zipFilename}`)
      onSavePackRecord(hydratedPack, packOptions, selectedPackType.label, appliedTemplate.templateId)
    } catch (error) {
      setDownloadStatus(error instanceof Error ? `ZIP export failed: ${error.message}` : 'ZIP export failed')
    }
  }

  const downloadStaticSite = async () => {
    try {
      const [{ buildDocumentationPackZip }, { buildStaticDocumentationSite }] = await Promise.all([
        import('../../lib/documentationPackZip'),
        import('../../lib/staticSiteExport'),
      ])
      const staticSite = buildStaticDocumentationSite(data, workspace.id)
      const zipBytes = buildDocumentationPackZip(staticSite)
      const zipBuffer = zipBytes.buffer.slice(zipBytes.byteOffset, zipBytes.byteOffset + zipBytes.byteLength) as ArrayBuffer
      const filename = `${safeFilename(workspace.name)}-static-documentation-site.zip`
      downloadBlobFile(filename, new Blob([zipBuffer], { type: 'application/zip' }))
      setDownloadStatus(`Static site ZIP downloaded: ${filename}`)
      onExport(`Static documentation site export generated: ${filename}`)
    } catch (error) {
      setDownloadStatus(error instanceof Error ? `Static site export failed: ${error.message}` : 'Static site export failed')
    }
  }

  return {
    actions: {
      downloadStaticSite,
      downloadZip,
      setPackType: (nextPackType: DocumentationPackType) => {
        setPackTypeState(nextPackType)
        resetPreviewStatus()
      },
      setPreviewFileName,
      setServiceId: (nextServiceId: string) => {
        setServiceIdState(nextServiceId)
        resetPreviewStatus()
      },
      setSiteId: (nextSiteId: string) => {
        setSiteIdState(nextSiteId)
        resetPreviewStatus()
      },
      setTemplateId: (nextTemplateId: string) => {
        setTemplateIdState(nextTemplateId)
        resetPreviewStatus()
      },
    },
    state: {
      appliedTemplate,
      downloadStatus,
      effectiveServiceId,
      effectiveSiteId,
      pack,
      packOptions,
      packTemplates,
      packType,
      previewFile,
      previewFileName,
      selectedPackType,
      selectedTemplate,
      serviceId,
      siteId,
      templateId,
      workspaceServices,
      workspaceSites,
      workspaceStats,
      zipFilename,
    },
  }
}
