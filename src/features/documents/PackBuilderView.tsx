import type { Template, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { buildDocumentationPack } from '../../lib/documentationPackBuilder'
import { createPackExportRecord } from '../../lib/documents'
import { PageHeader } from '../../components/panels/PageHeader'
import { PackBuilderPreviewPanel } from './PackBuilderPreviewPanel'
import { PackBuilderSettingsPanel } from './PackBuilderSettingsPanel'
import { usePackBuilderWorkflow } from './usePackBuilderWorkflow'

type PackBuilderViewProps = {
  workspace: Workspace
  data: LocalFirstData
  templates: Template[]
  /** The pack template to start with when the builder is opened from the template library. */
  initialTemplateId?: string
  onExport: (summary: string) => void
  onSavePackRecord: (pack: ReturnType<typeof buildDocumentationPack>, options: Parameters<typeof createPackExportRecord>[2], title: string, templateId?: string) => void
}

export function PackBuilderView({
  workspace,
  data,
  templates,
  initialTemplateId,
  onExport,
  onSavePackRecord,
}: PackBuilderViewProps) {
  const { actions, state } = usePackBuilderWorkflow({
    workspace,
    data,
    templates,
    initialTemplateId,
    onExport,
    onSavePackRecord,
  })
  const {
    appliedTemplate,
    downloadStatus,
    effectiveServiceId,
    effectiveSiteId,
    pack,
    packTemplates,
    packType,
    previewFile,
    selectedPackType,
    selectedTemplate,
    templateId,
    workspaceServices,
    workspaceSites,
    workspaceStats,
  } = state
  const otherWorkspaceCount = data.workspaces.filter((item) => item.id !== workspace.id && !item.archivedAt).length

  return (
    <section>
      <PageHeader title="Documentation Pack Builder" description={`Assemble real Markdown ZIP packs for ${workspace.name} with clear workspace and scope markings.`} />
      <div className="grid min-w-0 gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <PackBuilderSettingsPanel
          workspace={workspace}
          packType={packType}
          templateId={templateId}
          packTemplates={packTemplates}
          selectedTemplate={selectedTemplate}
          templateWarnings={appliedTemplate.warnings}
          selectedPackTypeDescription={selectedPackType.description}
          workspaceSites={workspaceSites}
          effectiveSiteId={effectiveSiteId}
          workspaceServices={workspaceServices}
          effectiveServiceId={effectiveServiceId}
          scopeLabel={pack.scopeLabel}
          workspaceStats={workspaceStats}
          otherWorkspaceCount={otherWorkspaceCount}
          onPackTypeChange={actions.setPackType}
          onTemplateChange={actions.setTemplateId}
          onSiteChange={actions.setSiteId}
          onServiceChange={actions.setServiceId}
        />
        <PackBuilderPreviewPanel
          pack={pack}
          previewFile={previewFile}
          downloadStatus={downloadStatus}
          workspaceName={workspace.name}
          workspaceStats={workspaceStats}
          otherWorkspaceCount={otherWorkspaceCount}
          onPreviewFileChange={actions.setPreviewFileName}
          onDownloadZip={actions.downloadZip}
          onDownloadStaticSite={actions.downloadStaticSite}
        />
      </div>
    </section>
  )
}
