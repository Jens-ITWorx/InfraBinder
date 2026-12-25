import type { ReactNode } from 'react'
import { Camera } from 'lucide-react'
import type { AttachmentCategory } from '../../types'
import { SelectInput } from '../../components/forms/FormControls'
import { Badge } from '../../components/panels/StatusBadge'
import { fieldTargetName, type FieldTarget } from './FieldModeTypes'
import { allowSameFileAgain } from '../../lib/browserFiles'

export function QuickFieldCapturePanel({
  captureText,
  captureFile,
  captureCategory,
  captureDescription,
  activeTarget,
  onCaptureTextChange,
  onCaptureFileChange,
  onCaptureCategoryChange,
  onCaptureDescriptionChange,
  onSaveCapture,
  saving,
  children,
}: {
  captureText: string
  captureFile?: File
  captureCategory: AttachmentCategory
  captureDescription: string
  activeTarget: FieldTarget | null
  onCaptureTextChange: (text: string) => void
  onCaptureFileChange: (file?: File) => void
  onCaptureCategoryChange: (category: AttachmentCategory) => void
  onCaptureDescriptionChange: (description: string) => void
  onSaveCapture: () => void
  saving: boolean
  /** Suggested links and the reason a save was refused, right above the button. */
  children: ReactNode
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <Camera size={17} className="text-indigo-700" />
        <h2 className="text-sm font-semibold text-slate-950">Quick field capture</h2>
      </div>
      <textarea
        aria-label="Field capture note"
        className="input mt-3 min-h-28 text-base"
        value={captureText}
        onChange={(event) => onCaptureTextChange(event.target.value)}
        placeholder="Short note from the floor: label photo taken, printer offline, switch port unclear..."
      />
      <div className="mt-3 grid gap-3 md:grid-cols-[1fr_220px]">
        <label className="block rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3">
          <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">Photo or evidence</span>
          <input
            data-testid="field-mode-camera-input"
            className="block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            type="file" onClick={allowSameFileAgain}
            accept="image/*,.pdf,.txt,.md,.csv"
            capture="environment"
            onChange={(event) => onCaptureFileChange(event.target.files?.[0])}
          />
          <span className="mt-2 block text-xs text-slate-500">{captureFile ? `Selected: ${captureFile.name}` : 'Use camera on mobile, or choose a local file.'}</span>
        </label>
        <SelectInput
          label="Evidence category"
          value={captureCategory}
          onChange={(value) => onCaptureCategoryChange(value as AttachmentCategory)}
          options={[
            ['asset_photo', 'Asset photo'],
            ['screenshot', 'Screenshot'],
            ['network_diagram', 'Network diagram'],
            ['manual', 'Manual'],
            ['other', 'Other'],
          ]}
        />
        <label className="block md:col-span-2">
          <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">Evidence description</span>
          <input className="input min-h-11 text-base" value={captureDescription} onChange={(event) => onCaptureDescriptionChange(event.target.value)} placeholder="What should support know about this evidence?" />
        </label>
      </div>
      {children}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button data-testid="field-mode-save-capture" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" disabled={saving} onClick={onSaveCapture}>
          <Camera size={15} /> Save field capture
        </button>
        {activeTarget ? <Badge tone="blue">Linked to {activeTarget.type}: {fieldTargetName(activeTarget)}</Badge> : <Badge>No object linked</Badge>}
      </div>
    </section>
  )
}
