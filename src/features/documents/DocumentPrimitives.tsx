import type { Document, DocumentVersion } from '../../types'
import { formatDateTime } from '../../lib/browserFiles'
import { Badge } from '../../components/panels/StatusBadge'

export function DocumentPreview({ markdown, fallback }: { markdown: string; fallback?: { workspace: string; scope: string; documentType: string; generatedAt?: string } }) {
  const blocks = markdown.split('\n')
  const title = blocks.find((line) => line.startsWith('# '))?.replace('# ', '') ?? 'Document preview'
  const workspace = blocks.find((line) => line.startsWith('Workspace:'))?.replace('Workspace:', '').trim()
  const scope = blocks.find((line) => line.startsWith('Scope:'))?.replace('Scope:', '').trim()
  const documentType = blocks.find((line) => line.startsWith('Document type:'))?.replace('Document type:', '').trim()
  const generatedAt = blocks.find((line) => line.startsWith('Generated at:'))?.replace('Generated at:', '').trim()
  return (
    <article className="min-h-[700px] overflow-hidden rounded-lg border border-[#dedce8] bg-white shadow-[0_1px_2px_rgba(26,27,34,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dedce8] bg-[#f8f6fc] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="ib-kicker">Live Markdown preview</div>
          <div className="mt-1 truncate font-semibold text-slate-950">{title}</div>
        </div>
        <Badge tone="blue">workspace scoped</Badge>
      </div>
      <div className="grid gap-2 border-b border-slate-200 bg-white px-4 py-4 text-sm sm:px-5 sm:grid-cols-2 2xl:grid-cols-4">
        <MetaPill label="Workspace" value={workspace || fallback?.workspace || 'Not specified'} />
        <MetaPill label="Scope" value={scope || fallback?.scope || 'Not specified'} />
        <MetaPill label="Document type" value={documentType || fallback?.documentType || 'Not specified'} />
        <MetaPill label="Generated at" value={(generatedAt || fallback?.generatedAt)?.slice(0, 19).replace('T', ' ') || 'Preview'} />
      </div>
      <div className="bg-slate-50 px-3 py-5 sm:px-8">
        <div className="mx-auto max-w-[920px] rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          {blocks.map((line, index) => {
            if (line.startsWith('# ')) return <h1 key={index} className="mb-5 border-b border-slate-200 pb-4 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{line.replace('# ', '')}</h1>
            if (line.startsWith('## ')) return <h2 key={index} className="mb-2 mt-7 text-lg font-semibold text-slate-950">{line.replace('## ', '')}</h2>
            if (line.startsWith('|')) return <pre key={index} className="overflow-x-auto whitespace-pre-wrap border-b border-slate-100 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-700">{line}</pre>
            if (line.startsWith('- ')) return <p key={index} className="ml-4 text-sm leading-7 text-slate-700">- {line.slice(2)}</p>
            if (line.startsWith('> ')) return <blockquote key={index} className="my-4 rounded-lg border-l-4 border-indigo-300 bg-indigo-50 p-3 text-sm text-indigo-900">{line.slice(2)}</blockquote>
            if (!line.trim()) return <div key={index} className="h-2" />
            return <p key={index} className="text-sm leading-7 text-slate-700">{line}</p>
          })}
        </div>
      </div>
    </article>
  )
}

export function MetaPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md border border-[#dedce8] bg-[#f8f6fc] px-3 py-2">
      <div className="ib-kicker">{label}</div>
      <div className="mt-1 break-words font-mono text-xs leading-5 text-slate-800" title={value}>{value}</div>
    </div>
  )
}

export function DocumentVersionHistory({
  document,
  versions,
  onCopyVersion,
  onDownloadVersion,
}: {
  document: Document
  versions: DocumentVersion[]
  onCopyVersion: (version: DocumentVersion) => void
  onDownloadVersion: (document: Document, version: DocumentVersion) => void
}) {
  const currentVersion = versions[0]?.versionNumber ?? 1
  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Version history</div>
        <Badge tone="blue">{versions.length || 1} version{(versions.length || 1) === 1 ? '' : 's'}</Badge>
      </div>
      <div className="mt-2 space-y-2">
        {versions.map((version) => (
          <div key={version.id} className="flex flex-col justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm sm:flex-row sm:items-center">
            <div>
              <span className="font-semibold text-slate-950">v{version.versionNumber}</span>
              {version.versionNumber === currentVersion && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Current</span>}
              <span className="ml-2 text-slate-500">{formatDateTime(version.createdAt)}</span>
              {version.notes && <div className="mt-1 text-xs text-slate-500">{version.notes}</div>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50" onClick={() => onCopyVersion(version)}>Copy</button>
              <button type="button" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50" onClick={() => onDownloadVersion(document, version)}>Download</button>
            </div>
          </div>
        ))}
        {!versions.length && <div className="text-sm text-slate-500">Version 1 is represented by the current saved document content.</div>}
      </div>
    </div>
  )
}

export function MiniMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-[#dedce8] bg-white p-3">
      <div className="ib-kicker">{label}</div>
      <div className="mt-1 text-lg font-semibold text-slate-950">{value}</div>
    </div>
  )
}

export function SeverityCard({ label, count, description }: { label: string; count: number; description: string; tone: 'red' | 'amber' | 'slate' }) {
  return (
    <div className="rounded-lg border border-[#dedce8] bg-white p-4 shadow-[0_1px_2px_rgba(26,27,34,0.04)]">
      <div className="ib-kicker">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-slate-950">{count}</div>
      <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
    </div>
  )
}
