import type { Template } from '../../types'
import { templateTabs } from '../../lib/templates'
import { Field, InfoTile, ModalShell } from './TemplateLibraryPrimitives'
import {
  TemplateDialogActions,
  TemplateDraftFields,
  TemplateImportEditor,
  WorkspaceStarterPreview,
} from './TemplateDialogSections'
import type { TemplateDraft } from './templateDialogTypes'
export type { TemplateDraft } from './templateDialogTypes'

export function CreateTemplateDialog({
  draft,
  error,
  onDraftChange,
  onCancel,
  onSave,
}: {
  draft: TemplateDraft
  error: string
  onDraftChange: (draft: TemplateDraft) => void
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <ModalShell title="Create custom template" onClose={onCancel}>
      <TemplateDraftFields draft={draft} onDraftChange={onDraftChange} />
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Do not add customer names, workspace IDs, passwords, tokens or API keys to templates.</div>
      {error && <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</div>}
      <TemplateDialogActions confirmLabel="Save template" confirmTestId="save-template" onCancel={onCancel} onConfirm={onSave} />
    </ModalShell>
  )
}

export function ImportTemplatesDialog({
  importText,
  importError,
  onImportTextChange,
  onCancel,
  onSubmit,
}: {
  importText: string
  importError: string
  onImportTextChange: (text: string) => void
  onCancel: () => void
  onSubmit: () => void
}) {
  return (
    <ModalShell title="Import templates JSON" onClose={onCancel}>
      <TemplateImportEditor importText={importText} importError={importError} onImportTextChange={onImportTextChange} />
      <TemplateDialogActions confirmLabel="Review import" confirmTestId="submit-template-import" onCancel={onCancel} onConfirm={onSubmit} />
    </ModalShell>
  )
}

export function TemplatePreviewDialog({ template, onClose }: { template: Template; onClose: () => void }) {
  return (
    <ModalShell title={template.name} onClose={onClose}>
      <p className="text-sm leading-6 text-slate-600">{template.description}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <InfoTile label="Type" value={templateTabs.find((tab) => tab.type === template.templateType)?.label ?? template.templateType} />
        <InfoTile label="Scope" value="Global template - No customer data" />
      </div>
      <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-black p-4 text-xs leading-5 text-slate-800">{JSON.stringify(template.content, null, 2)}</pre>
      <div className="mt-5 flex justify-end">
        <button className="rounded-lg bg-black px-3 py-2 text-sm font-medium text-slate-800" onClick={onClose}>Close preview</button>
      </div>
    </ModalShell>
  )
}

export function WorkspaceStarterDialog({
  starter,
  starterName,
  onStarterNameChange,
  onCancel,
  onConfirm,
}: {
  starter: Template
  starterName: string
  onStarterNameChange: (name: string) => void
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <ModalShell title={`Create workspace from ${starter.name}`} onClose={onCancel}>
      <p className="text-sm leading-6 text-slate-600">Preview the starter, name the workspace and confirm. Starter objects are created inside the new workspace only.</p>
      <Field label="Workspace name">
        <input data-testid="starter-workspace-name" value={starterName} onChange={(event) => onStarterNameChange(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </Field>
      <WorkspaceStarterPreview starter={starter} />
      {!starterName.trim() && <p role="status" className="mt-3 text-sm text-slate-600">Give the workspace a name to create it.</p>}
      <TemplateDialogActions confirmLabel="Create workspace" confirmTestId="confirm-create-workspace-from-starter" confirmDisabled={!starterName.trim()} onCancel={onCancel} onConfirm={onConfirm} />
    </ModalShell>
  )
}
