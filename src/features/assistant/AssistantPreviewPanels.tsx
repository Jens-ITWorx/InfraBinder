import { ClipboardCopy, Sparkles } from 'lucide-react'

export function AssistantDraftPanel({
  markdown,
  nextAction,
  copyStatus,
  onCopyDraft,
}: {
  markdown: string
  nextAction: string
  copyStatus: string
  onCopyDraft: () => void
}) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-950">Draft preview</h2>
          <p className="text-sm text-slate-500">Made by fixed rules, so check it before use. {nextAction}</p>
        </div>
        <button data-testid="assistant-copy-draft" className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" onClick={onCopyDraft}>
          <ClipboardCopy size={15} /> Copy draft
        </button>
      </div>
      {copyStatus && <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{copyStatus}</div>}
      <pre data-testid="assistant-draft-preview" className="max-h-[460px] overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-black p-4 text-sm leading-6 text-slate-800">{markdown}</pre>
    </article>
  )
}

export function AssistantContextPanel({ contextJson }: { contextJson: string }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles size={17} className="text-indigo-600" />
        <h2 className="text-base font-semibold text-slate-950">Context preview</h2>
      </div>
      <p className="mb-3 text-sm leading-6 text-slate-600">A sample of the records these rules read, with secret values removed: at most ten of each type. It is not sent anywhere.</p>
      <pre data-testid="assistant-context-preview" className="max-h-[420px] overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-700">{contextJson}</pre>
    </article>
  )
}
