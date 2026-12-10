import { useMemo, useState } from 'react'
import type { AttachmentCategory, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import type { QuickCaptureInput } from '../../types/captureContracts'
import { PageHeader } from '../../components/panels/PageHeader'
import { buildFieldModeDocumentOptions, buildFieldModeSummary } from '../../lib/fieldMode'
import { buildDocumentMarkdown } from '../../lib/workspaceMarkdown'
import { FieldMetric, QuickFieldCapturePanel, SelectedFieldContextPanel, type FieldTarget } from './FieldModePanels'
import { FieldLookupPanel } from './FieldLookupPanel'

export function FieldModeView({
  workspace,
  data,
  onAddCapture,
  attachmentHandlers,
  onOpenAssets,
  onOpenProcedures,
}: {
  workspace: Workspace
  data: LocalFirstData
  onAddCapture: (note: QuickCaptureInput) => void
  attachmentHandlers: AttachmentHandlers
  onOpenAssets: () => void
  onOpenProcedures: () => void
}) {
  const [query, setQuery] = useState('')
  const [captureText, setCaptureText] = useState('')
  const [captureFile, setCaptureFile] = useState<File | undefined>()
  const [captureCategory, setCaptureCategory] = useState<AttachmentCategory>('asset_photo')
  const [captureDescription, setCaptureDescription] = useState('')
  const [target, setTarget] = useState<FieldTarget | null>(null)
  const [status, setStatus] = useState('')
  const summary = useMemo(() => buildFieldModeSummary(data, workspace.id, query), [data, query, workspace.id])
  const activeTarget = target && target.item.workspaceId === workspace.id ? target : null

  const saveCapture = () => {
    if (!captureText.trim()) {
      setStatus('Add a short field note first')
      window.setTimeout(() => setStatus(''), 1800)
      return
    }
    onAddCapture({
      rawText: captureText.trim(),
      captureType: 'raw_note',
      linkedObjectIds: activeTarget ? [activeTarget.item.id] : [],
      attachmentFile: captureFile,
      attachmentCategory: captureCategory,
      attachmentDescription: captureDescription,
    })
    setCaptureText('')
    setCaptureFile(undefined)
    setCaptureDescription('')
    setStatus('Field capture saved locally')
    window.setTimeout(() => setStatus(''), 1800)
  }

  const copyDocument = (nextTarget: FieldTarget) => {
    const markdown = buildDocumentMarkdown(data, buildFieldModeDocumentOptions(workspace.id, nextTarget.type, nextTarget.item.id))
    if (!navigator.clipboard?.writeText) {
      setStatus('Clipboard unavailable; open Document Generator for download')
      window.setTimeout(() => setStatus(''), 2200)
      return
    }
    void navigator.clipboard.writeText(markdown).then(() => {
      setStatus(`${nextTarget.type === 'asset' ? 'Asset fiche' : 'Procedure'} Markdown copied`)
      window.setTimeout(() => setStatus(''), 1800)
    }).catch(() => {
      setStatus('Clipboard blocked; open Document Generator for download')
      window.setTimeout(() => setStatus(''), 2200)
    })
  }

  return (
    <section data-testid="field-mode-view">
      <PageHeader
        title="Field Mode"
        description={`Fast mobile lookup, capture and evidence for ${workspace.name}. Everything stays local to this browser.`}
      />

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <FieldMetric label="Scope" value={`${workspace.name} only`} />
        <FieldMetric label="Open captures" value={String(summary.openCaptures)} />
        <FieldMetric label="Lookup targets" value={String(summary.attachmentTargets)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <FieldLookupPanel
            query={query}
            summary={summary}
            activeTarget={activeTarget}
            onQueryChange={setQuery}
            onTargetChange={setTarget}
            onCopyDocument={copyDocument}
            onOpenAssets={onOpenAssets}
            onOpenProcedures={onOpenProcedures}
          />

          <QuickFieldCapturePanel
            captureText={captureText}
            captureFile={captureFile}
            captureCategory={captureCategory}
            captureDescription={captureDescription}
            activeTarget={activeTarget}
            onCaptureTextChange={setCaptureText}
            onCaptureFileChange={setCaptureFile}
            onCaptureCategoryChange={setCaptureCategory}
            onCaptureDescriptionChange={setCaptureDescription}
            onSaveCapture={saveCapture}
          />
        </div>

        <SelectedFieldContextPanel
          workspace={workspace}
          data={data}
          activeTarget={activeTarget}
          attachmentHandlers={attachmentHandlers}
          onCopyDocument={copyDocument}
        />
      </div>

      {status && <div data-testid="field-mode-status" role="status" className="fixed right-4 top-16 z-[60] max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-lg">{status}</div>}
    </section>
  )
}
