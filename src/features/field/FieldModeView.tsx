import { useMemo, useState } from 'react'
import type { AttachmentCategory, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AttachmentHandlers } from '../../types/viewContracts'
import type { QuickCaptureInput } from '../../types/captureContracts'
import { PageHeader } from '../../components/panels/PageHeader'
import { buildFieldModeDocumentOptions, buildFieldModeSummary } from '../../lib/fieldMode'
import type { CaptureSaveResult } from '../../lib/captureTypes'
import { buildDocumentMarkdown } from '../../lib/workspaceMarkdown'
import { FieldMetric, QuickFieldCapturePanel, SelectedFieldContextPanel, type FieldTarget } from './FieldModePanels'
import { FieldLookupPanel } from './FieldLookupPanel'
import { CaptureError, CaptureLinks } from '../shared/CaptureLinks'
import { useCaptureDraft } from '../shared/useCaptureDraft'
import { useTransientText } from '../../lib/transientText'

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
  onAddCapture: (note: QuickCaptureInput) => Promise<CaptureSaveResult>
  attachmentHandlers: AttachmentHandlers
  onOpenAssets: () => void
  onOpenProcedures: () => void
}) {
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [savedCount, setSavedCount] = useState(0)
  const [captureText, setCaptureText] = useState('')
  const [captureFile, setCaptureFile] = useState<File | undefined>()
  const [captureCategory, setCaptureCategory] = useState<AttachmentCategory>('asset_photo')
  const [captureDescription, setCaptureDescription] = useState('')
  const [target, setTarget] = useState<FieldTarget | null>(null)
  const [status, showStatus] = useTransientText()
  const summary = useMemo(() => buildFieldModeSummary(data, workspace.id, query, showAll ? Infinity : undefined), [data, query, showAll, workspace.id])
  const activeTarget = target && target.item.workspaceId === workspace.id ? target : null
  const capture = useCaptureDraft({ data, workspaceId: workspace.id, text: captureText, linkedId: activeTarget?.item.id, onSave: onAddCapture })

  const selectTarget = (nextTarget: FieldTarget) => {
    setTarget(nextTarget)
    // Below xl the details sit under the lists, out of sight on a phone.
    if (window.innerWidth < 1280) window.requestAnimationFrame(() => document.getElementById('field-context')?.scrollIntoView({ block: 'start' }))
  }

  const saveCapture = async () => {
    const saved = await capture.save({
      captureType: 'raw_note',
      attachmentFile: captureFile,
      attachmentCategory: captureCategory,
      attachmentDescription: captureDescription,
    })
    if (!saved) return
    setCaptureText('')
    setCaptureFile(undefined)
    setCaptureDescription('')
    setSavedCount((count) => count + 1)
    showStatus('Field capture saved locally')
  }

  const copyDocument = (nextTarget: FieldTarget) => {
    const markdown = buildDocumentMarkdown(data, buildFieldModeDocumentOptions(workspace.id, nextTarget.type, nextTarget.item.id))
    if (!navigator.clipboard?.writeText) {
      showStatus('Clipboard unavailable; open Document Generator for download')
      return
    }
    void navigator.clipboard.writeText(markdown).then(() => {
      showStatus(`${{ asset: 'Asset fiche', procedure: 'Procedure', location: 'Location' }[nextTarget.type]} Markdown copied`)
    }).catch(() => {
      showStatus('Clipboard blocked; open Document Generator for download')
    })
  }

  return (
    <section data-testid="field-mode-view">
      <PageHeader
        title="Field Mode"
        description={`Fast mobile lookup, capture and evidence for ${workspace.name}. Everything stays local to this browser.`}
      />

      <div className="mb-4 grid grid-cols-2 gap-2 max-md:[&>*:first-child]:col-span-2 md:grid-cols-3">
        <FieldMetric label="Scope" value={`${workspace.name} only`} />
        <FieldMetric label="Open captures" value={String(summary.openCaptures)} />
        <FieldMetric label="Lookup targets" value={String(summary.attachmentTargets)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <FieldLookupPanel
            data={data}
            query={query}
            summary={summary}
            activeTarget={activeTarget}
            onQueryChange={(value) => { setQuery(value); setShowAll(false) }}
            onTargetChange={selectTarget}
            onShowAll={() => setShowAll(true)}
            onCopyDocument={copyDocument}
            onOpenAssets={onOpenAssets}
            onOpenProcedures={onOpenProcedures}
          />

          <QuickFieldCapturePanel
            key={savedCount}
            captureText={captureText}
            captureFile={captureFile}
            captureCategory={captureCategory}
            captureDescription={captureDescription}
            activeTarget={activeTarget}
            onCaptureTextChange={setCaptureText}
            onCaptureFileChange={setCaptureFile}
            onCaptureCategoryChange={setCaptureCategory}
            onCaptureDescriptionChange={setCaptureDescription}
            onSaveCapture={() => void saveCapture()}
            saving={capture.saving}
          >
            <CaptureLinks data={data} ids={capture.suggestedIds} onRemove={capture.removeLink} />
            <CaptureError text={capture.error} />
          </QuickFieldCapturePanel>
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
