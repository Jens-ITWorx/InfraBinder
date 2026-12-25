import { useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { SavedDocumentOptions } from '../../lib/documents'
import type { DocumentOptions } from '../../lib/workspaceTypes'
import { changeDocumentOptions, documentScopeProblem, documentScopeRecords, documentTypeRules, type DocumentTarget } from '../../lib/documentScopes'
import { buildDocumentMarkdown } from '../../lib/workspaceMarkdown'
import { renderMarkdownDocumentTemplate, templateSupportsScope } from '../../lib/documentTemplates'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { PageHeader } from '../../components/panels/PageHeader'
import { DocumentPreview } from './DocumentPrimitives'
import { DocumentGeneratorSettingsPanel } from './DocumentGeneratorSettingsPanel'
import { useTransientText } from '../../lib/transientText'

type DocumentGeneratorViewProps = {
  workspace: Workspace
  data: LocalFirstData
  /** The record and document type to start with when the generator is opened from a record. */
  target?: DocumentTarget
  onSaveDocument: (options: SavedDocumentOptions, content: string) => void
}

export function DocumentGeneratorView({ workspace, data, target, onSaveDocument }: DocumentGeneratorViewProps) {
  const [copyStatus, flashStatus] = useTransientText()
  const { templateId = '', ...start } = target ?? {}
  const [markdownTemplateId, setMarkdownTemplateId] = useState(templateId)
  const [chosen, setChosen] = useState<DocumentOptions>({
    workspaceId: workspace.id,
    scope: 'asset',
    documentType: 'asset fiche',
    detailLevel: 'standard',
    includeRelations: true,
    includeKnownIssues: true,
    includeProcedures: true,
    includeMissingInfo: true,
    includeSupportNotes: true,
    includeNetworkSummary: true,
    ...start,
  })
  const options = changeDocumentOptions(data, { ...chosen, workspaceId: workspace.id }, {})
  const markdownTemplates = data.templates.filter((template) => template.templateType === 'markdown_document' && !template.archivedAt && templateSupportsScope(template, options.scope))
  const template = markdownTemplates.find((item) => item.id === markdownTemplateId)
  let problem = documentScopeProblem(data, options)
  let markdown = ''
  try {
    markdown = template && !problem
      ? renderMarkdownDocumentTemplate(data, template, { workspaceId: workspace.id, scope: options.scope, scopeId: options.scopeId, generatedAt: new Date().toISOString() })
      : buildDocumentMarkdown(data, options)
  } catch (error) {
    problem = error instanceof Error ? error.message : 'This document could not be generated.'
  }

  const copyMarkdown = () => {
    if (!navigator.clipboard?.writeText) return flashStatus('Clipboard unavailable; use Download .md', 2200)
    void navigator.clipboard.writeText(markdown)
      .then(() => flashStatus('Markdown copied'))
      .catch(() => flashStatus('Clipboard blocked; use Download .md', 2200))
  }
  const downloadMarkdown = () => {
    downloadTextFile(`${safeFilename(workspace.name)}-${safeFilename(options.documentType)}.md`, markdown, 'text/markdown;charset=utf-8')
    flashStatus('Markdown downloaded')
  }
  const saveDocument = () => {
    onSaveDocument({ ...options, templateId: template?.id }, markdown)
    flashStatus('Saved to Documentation Center')
  }

  return (
    <section>
      <PageHeader title="Document Generator" description={`Generate readable Markdown previews using only ${workspace.name} data.`} />
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <DocumentGeneratorSettingsPanel
          workspace={workspace}
          options={options}
          scopes={documentTypeRules[options.documentType].scopes}
          records={documentScopeRecords(data, workspace.id, options.scope)}
          markdownTemplates={markdownTemplates}
          markdownTemplateId={template?.id ?? ''}
          problem={problem}
          copyStatus={copyStatus}
          onChange={(change) => setChosen(changeDocumentOptions(data, options, change))}
          onMarkdownTemplateChange={setMarkdownTemplateId}
          onCopyMarkdown={copyMarkdown}
          onDownloadMarkdown={downloadMarkdown}
          onSaveDocument={saveDocument}
        />
        <DocumentPreview markdown={markdown} fallback={{ workspace: workspace.name, scope: options.scope, documentType: options.documentType }} />
      </div>
    </section>
  )
}
