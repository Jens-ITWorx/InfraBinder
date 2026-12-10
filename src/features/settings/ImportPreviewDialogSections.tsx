import type { ImportPreview } from '../../lib/importExport'
import { SettingLine } from './SettingsPrimitives'

export type ImportPreviewTab = 'summary' | 'objects' | 'conflicts' | 'warnings'

export function ImportPreviewTabs({
  activeTab,
  preview,
  onTabChange,
}: {
  activeTab: ImportPreviewTab
  preview: ImportPreview
  onTabChange: (tab: ImportPreviewTab) => void
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Import preview sections">
      {[
        ['summary', 'Summary'],
        ['objects', 'Objects'],
        ['conflicts', `Conflicts (${preview.conflicts.length})`],
        ['warnings', `Warnings (${preview.warnings.length})`],
      ].map(([key, label]) => (
        <button
          key={key}
          type="button"
          data-testid={`import-preview-tab-${key}`}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${activeTab === key ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
          onClick={() => onTabChange(key as ImportPreviewTab)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export function ImportPreviewBody({ activeTab, preview }: { activeTab: ImportPreviewTab; preview: ImportPreview }) {
  const visibleCollections = preview.collectionList.filter((item) => item.incomingCount > 0 || item.conflictCount > 0 || item.warningCount > 0)
  const previewTotals = visibleCollections.reduce((totals, item) => ({
    newCount: totals.newCount + item.newCount,
    duplicateCount: totals.duplicateCount + item.duplicateCount,
    skippedCount: totals.skippedCount + item.skippedCount,
  }), { newCount: 0, duplicateCount: 0, skippedCount: 0 })

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      {activeTab === 'summary' && (
        <div className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <SettingLine label="Incoming collections" value={String(visibleCollections.length)} />
          <SettingLine label="New records" value={String(previewTotals.newCount)} />
          <SettingLine label="Duplicates" value={String(previewTotals.duplicateCount)} />
          <SettingLine label="Default skipped" value={String(previewTotals.skippedCount)} />
        </div>
      )}
      {activeTab === 'objects' && <ImportObjectsTable visibleCollections={visibleCollections} />}
      {activeTab === 'conflicts' && <ImportConflictsList preview={preview} />}
      {activeTab === 'warnings' && <ImportWarningsList preview={preview} />}
    </div>
  )
}

function ImportObjectsTable({ visibleCollections }: { visibleCollections: ImportPreview['collectionList'] }) {
  return (
    <div className="max-h-72 overflow-x-auto overflow-y-auto">
      <div className="grid min-w-[620px] grid-cols-[1.3fr_repeat(6,.7fr)] gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <span>Collection</span><span>Incoming</span><span>Local</span><span>New</span><span>Conflict</span><span>Duplicate</span><span>Skipped</span>
      </div>
      <div className="mt-2 space-y-1 text-sm text-slate-700">
        {visibleCollections.map((item) => (
          <div key={item.collection} className="grid min-w-[620px] grid-cols-[1.3fr_repeat(6,.7fr)] gap-1 rounded-md bg-white px-2 py-1">
            <span className="font-medium">{item.label}</span>
            <span>{item.incomingCount}</span>
            <span>{item.localCount}</span>
            <span>{item.newCount}</span>
            <span>{item.conflictCount}</span>
            <span>{item.duplicateCount}</span>
            <span>{item.skippedCount}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ImportConflictsList({ preview }: { preview: ImportPreview }) {
  return (
    <div className="max-h-72 overflow-y-auto text-sm leading-6 text-slate-600">
      {preview.conflicts.length
        ? preview.conflicts.map((conflict) => <div className="rounded-md bg-white px-2 py-1" key={`${conflict.type}-${conflict.collection}-${conflict.incomingId}`}>- {conflict.label} ({conflict.action.replaceAll('-', ' ')})</div>)
        : <div>No conflicts detected. Merge can add new records safely.</div>}
    </div>
  )
}

function ImportWarningsList({ preview }: { preview: ImportPreview }) {
  return (
    <div className="space-y-2 text-sm leading-6 text-amber-900">
      {preview.warnings.map((warning) => <div className="rounded-md border border-amber-100 bg-amber-50 px-2 py-1" key={warning}>{warning}</div>)}
    </div>
  )
}
