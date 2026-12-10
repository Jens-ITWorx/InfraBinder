import type { PackExport } from '../../types'
import { downloadTextFile, formatDateTime, safeFilename } from '../../lib/browserFiles'
import { Badge } from '../../components/panels/StatusBadge'

export function PackExportRecordCard({
  packExport,
  onArchivePack,
}: {
  packExport: PackExport
  onArchivePack: (packExport: PackExport) => void
}) {
  return (
    <article className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h3 className="font-semibold text-slate-950">{packExport.title}</h3>
          <p className="mt-1 text-sm text-slate-600">{packExport.packType} - {packExport.fileNames.length} files - generated {formatDateTime(packExport.generatedAt)}</p>
        </div>
        <Badge tone="blue">{packExport.templateId ? 'Template applied' : 'No template'}</Badge>
      </div>
      <pre className="mt-3 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-700">{packExport.fileNames.join('\n')}</pre>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => downloadTextFile(`${safeFilename(packExport.title)}-pack-history.json`, JSON.stringify(packExport, null, 2), 'application/json;charset=utf-8')}>Download metadata</button>
        <button className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50" onClick={() => onArchivePack(packExport)}>Archive</button>
      </div>
    </article>
  )
}
