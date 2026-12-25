import type { Template, TemplateType } from '../../types'
import { templateBodyHints } from '../../lib/customTemplateContent'
import { previewTemplateApplication, templateTabs } from '../../lib/templates'
import { Field } from './TemplateLibraryPrimitives'
import type { TemplateDraft } from './templateDialogTypes'

export function TemplateDraftFields({
  draft,
  onDraftChange,
}: {
  draft: TemplateDraft
  onDraftChange: (draft: TemplateDraft) => void
}) {
  const hint = templateBodyHints[draft.templateType]
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Template type">
          <select value={draft.templateType} onChange={(event) => onDraftChange({ ...draft, templateType: event.target.value as TemplateType })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {templateTabs.map((tab) => <option key={tab.type} value={tab.type}>{tab.label}</option>)}
          </select>
        </Field>
        <Field label="Name">
          <input data-testid="template-name-input" value={draft.name} onChange={(event) => onDraftChange({ ...draft, name: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </Field>
        <Field label="Category">
          <input value={draft.category} onChange={(event) => onDraftChange({ ...draft, category: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </Field>
        <Field label="Tags">
          <input value={draft.tags} onChange={(event) => onDraftChange({ ...draft, tags: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </Field>
      </div>
      <Field label="Description">
        <input value={draft.description} onChange={(event) => onDraftChange({ ...draft, description: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </Field>
      <Field label={hint.label}>
        <textarea data-testid="template-body-input" placeholder={hint.placeholder} value={draft.body} onChange={(event) => onDraftChange({ ...draft, body: event.target.value })} rows={7} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </Field>
    </>
  )
}

export function TemplateDialogActions({
  cancelLabel = 'Cancel',
  confirmLabel,
  confirmTestId,
  confirmDisabled = false,
  onCancel,
  onConfirm,
}: {
  cancelLabel?: string
  confirmLabel: string
  confirmTestId?: string
  confirmDisabled?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium" onClick={onCancel}>{cancelLabel}</button>
      <button data-testid={confirmTestId} disabled={confirmDisabled} className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50" onClick={onConfirm}>{confirmLabel}</button>
    </div>
  )
}

export function TemplateImportEditor({
  importText,
  importError,
  onImportTextChange,
}: {
  importText: string
  importError: string
  onImportTextChange: (text: string) => void
}) {
  return (
    <>
      <p className="text-sm leading-6 text-slate-600">Import custom global templates only. Templates with workspace IDs, customer names or secret-like text are rejected before confirmation.</p>
      <Field label="Templates JSON">
        <textarea data-testid="template-import-text" value={importText} onChange={(event) => onImportTextChange(event.target.value)} rows={10} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" placeholder='{"app":"InfraBinder","scope":"global-templates","templates":[]}' />
      </Field>
      {importError && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{importError}</div>}
    </>
  )
}

export function WorkspaceStarterPreview({
  starter,
}: {
  starter: Template
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <div className="font-medium text-slate-950">This will create</div>
      <ul className="mt-2 space-y-1">
        {previewTemplateApplication(starter).map((line) => <li key={line}>- {line}</li>)}
      </ul>
    </div>
  )
}
