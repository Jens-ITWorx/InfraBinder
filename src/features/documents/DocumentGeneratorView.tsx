import { useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { buildDocumentMarkdown } from '../../lib/workspaceMarkdown'
import { byWorkspace } from '../../lib/workspaceSelectors'
import type { DocumentOptions } from '../../lib/workspaceTypes'
import { renderMarkdownDocumentTemplate } from '../../lib/documentTemplates'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { PageHeader } from '../../components/panels/PageHeader'
import { DocumentPreview } from './DocumentPrimitives'
import { DocumentGeneratorSettingsPanel } from './DocumentGeneratorSettingsPanel'

type DocumentGeneratorViewProps = {
  workspace: Workspace
  data: LocalFirstData
  onSaveDocument: (options: DocumentOptions, content: string) => void
}

export function DocumentGeneratorView({ workspace, data, onSaveDocument }: DocumentGeneratorViewProps) {
  const workspaceSites = byWorkspace(data.sites, workspace.id)
  const workspaceLocations = byWorkspace(data.locations, workspace.id)
  const workspaceAssets = byWorkspace(data.assets, workspace.id)
  const workspaceUsers = byWorkspace(data.users, workspace.id)
  const workspaceServices = byWorkspace(data.services, workspace.id)
  const workspaceProcedures = byWorkspace(data.procedures, workspace.id)
  const workspaceKnownIssues = byWorkspace(data.knownIssues, workspace.id)
  const workspaceVendors = byWorkspace(data.vendors, workspace.id)
  const workspaceLicenses = byWorkspace(data.licenses, workspace.id)
  const workspaceContracts = byWorkspace(data.contracts, workspace.id)
  const [copyStatus, setCopyStatus] = useState('')
  const [markdownTemplateId, setMarkdownTemplateId] = useState('')
  const [options, setOptions] = useState<DocumentOptions>({
    workspaceId: workspace.id,
    scope: 'asset',
    scopeId: workspaceAssets[0]?.id,
    documentType: 'asset fiche',
    detailLevel: 'standard',
    includeRelations: true,
    includeKnownIssues: true,
    includeProcedures: true,
    includeMissingInfo: true,
    includeSupportNotes: true,
    includeNetworkSummary: true,
  })
  const normalizedOptions = { ...options, workspaceId: workspace.id }
  const scopeOptions = (() => {
    if (normalizedOptions.scope === 'site') return workspaceSites
    if (normalizedOptions.scope === 'location') return workspaceLocations
    if (normalizedOptions.scope === 'user') return workspaceUsers
    if (normalizedOptions.scope === 'service') return workspaceServices
    if (normalizedOptions.scope === 'procedure') return workspaceProcedures
    if (normalizedOptions.scope === 'known issue') return workspaceKnownIssues
    if (normalizedOptions.scope === 'vendor') return workspaceVendors
    if (normalizedOptions.scope === 'license') return workspaceLicenses
    if (normalizedOptions.scope === 'contract') return workspaceContracts
    return workspaceAssets
  })()
  const validScopeId = scopeOptions.some((item) => item.id === normalizedOptions.scopeId) ? normalizedOptions.scopeId : scopeOptions[0]?.id
  const effectiveOptions = { ...normalizedOptions, scopeId: validScopeId }
  const markdownTemplates = data.templates.filter((template) => template.templateType === 'markdown_document' && !template.archivedAt)
  const selectedMarkdownTemplate = markdownTemplates.find((template) => template.id === markdownTemplateId)
  const markdown = selectedMarkdownTemplate
    ? renderMarkdownDocumentTemplate(data, selectedMarkdownTemplate, {
        workspaceId: workspace.id,
        scope: effectiveOptions.scope,
        scopeId: effectiveOptions.scopeId,
        generatedAt: new Date().toISOString(),
      })
    : buildDocumentMarkdown(data, effectiveOptions)
  const documentFilename = `${safeFilename(workspace.name)}-${safeFilename(effectiveOptions.documentType)}.md`
  const copyMarkdown = () => {
    if (!navigator.clipboard?.writeText) {
      setCopyStatus('Clipboard unavailable; use Download .md')
      window.setTimeout(() => setCopyStatus(''), 2200)
      return
    }
    void navigator.clipboard.writeText(markdown).then(() => {
      setCopyStatus('Markdown copied')
      window.setTimeout(() => setCopyStatus(''), 1800)
    }).catch(() => {
      setCopyStatus('Clipboard blocked; use Download .md')
      window.setTimeout(() => setCopyStatus(''), 2200)
    })
  }
  const downloadMarkdown = () => {
    downloadTextFile(documentFilename, markdown, 'text/markdown;charset=utf-8')
    setCopyStatus('Markdown downloaded')
    window.setTimeout(() => setCopyStatus(''), 1800)
  }
  const saveDocument = () => {
    onSaveDocument(effectiveOptions, markdown)
    setCopyStatus('Saved to Documentation Center')
    window.setTimeout(() => setCopyStatus(''), 1800)
  }
  return (
    <section>
      <PageHeader title="Document Generator" description={`Generate readable Markdown previews using only ${workspace.name} data.`} />
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <DocumentGeneratorSettingsPanel
          workspace={workspace}
          normalizedOptions={normalizedOptions}
          effectiveOptions={effectiveOptions}
          scopeOptions={scopeOptions}
          markdownTemplates={markdownTemplates}
          markdownTemplateId={markdownTemplateId}
          copyStatus={copyStatus}
          onOptionsChange={setOptions}
          onMarkdownTemplateChange={setMarkdownTemplateId}
          onCopyMarkdown={copyMarkdown}
          onDownloadMarkdown={downloadMarkdown}
          onSaveDocument={saveDocument}
        />
        <DocumentPreview markdown={markdown} />
      </div>
    </section>
  )
}
