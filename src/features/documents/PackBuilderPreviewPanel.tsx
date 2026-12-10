import { Download } from 'lucide-react'
import type { buildDocumentationPack } from '../../lib/documentationPackBuilder'
import { Badge } from '../../components/panels/StatusBadge'
import { FormField } from '../../components/forms/FormControls'
import { MiniMetric } from './DocumentPrimitives'

type PackBuilderStats = { files: number; sites: number; assets: number; services: number; debt: number; attachments: number }
type DocumentationPack = ReturnType<typeof buildDocumentationPack>
type DocumentationPackFile = DocumentationPack['files'][number]

export function PackBuilderPreviewPanel({
  pack,
  previewFile,
  downloadStatus,
  workspaceName,
  workspaceStats,
  otherWorkspaceCount,
  onPreviewFileChange,
  onDownloadZip,
  onDownloadStaticSite,
}: {
  pack: DocumentationPack
  previewFile?: DocumentationPackFile
  downloadStatus: string
  workspaceName: string
  workspaceStats: PackBuilderStats
  otherWorkspaceCount: number
  onPreviewFileChange: (fileName: string) => void
  onDownloadZip: () => void
  onDownloadStaticSite: () => void
}) {
  const attachmentTree = pack.binaryFiles.length
    ? `\n|-- attachments/\n${pack.binaryFiles.map((file, index) => `${index === pack.binaryFiles.length - 1 ? '    \\--' : '    |--'} ${file.name.replace('attachments/', '')}`).join('\n')}`
    : ''
  const packTree = `${pack.folderName}/\n${pack.files.map((file) => `|-- ${file.name}`).join('\n')}${attachmentTree}\n\nIncluded: current workspace data only\nExcluded: all other workspaces`

  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-950">Pack tree preview</h2>
        <div className="flex flex-wrap gap-2">
          <Badge tone="blue">{pack.includedCount} files included</Badge>
          <Badge>{otherWorkspaceCount} workspaces excluded</Badge>
        </div>
      </div>
      <pre className="max-h-[360px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-6 text-slate-100 sm:text-sm sm:leading-7">{packTree}</pre>
      <div className="mt-4 grid gap-2 lg:grid-cols-[1fr_auto_auto]">
        <FormField label="Preview file">
          <select data-testid="pack-preview-file-select" className="input" value={previewFile?.name ?? ''} onChange={(event) => onPreviewFileChange(event.target.value)}>
            {pack.files.map((file) => <option key={file.name} value={file.name}>{file.name}</option>)}
          </select>
        </FormField>
        <button data-testid="generate-zip-pack" className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-600 lg:mt-6" onClick={onDownloadZip}>
          <Download size={15} /> Generate ZIP
        </button>
        <button data-testid="generate-static-site" className="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-white px-4 py-2 text-sm font-medium text-indigo-800 shadow-sm hover:bg-indigo-50 lg:mt-6" onClick={onDownloadStaticSite}>
          <Download size={15} /> Static site ZIP
        </button>
      </div>
      {downloadStatus && <div className={`mt-3 rounded-lg border px-3 py-2 text-sm font-medium ${downloadStatus.includes('failed') ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{downloadStatus}</div>}
      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-sm font-semibold">Pack summary</h3>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Includes {workspaceStats.sites} sites, {workspaceStats.assets} assets, {workspaceStats.services} services, {workspaceStats.attachments} attachment metadata records and {workspaceStats.debt} documentation debt items from {workspaceName}. All other workspaces are excluded from the ZIP.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <MiniMetric label="Sites" value={workspaceStats.sites} />
          <MiniMetric label="Assets" value={workspaceStats.assets} />
          <MiniMetric label="Services" value={workspaceStats.services} />
          <MiniMetric label="Evidence" value={workspaceStats.attachments} />
          <MiniMetric label="Debt" value={workspaceStats.debt} />
        </div>
      </div>
      {previewFile && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold">File preview</h3>
          <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-800">{previewFile.content}</pre>
        </div>
      )}
    </div>
  )
}
