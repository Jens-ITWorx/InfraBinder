import { useMemo, useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import {
  buildAssistantDraft,
  buildAssistantPromptContext,
  buildAssistantWorkspaceSummary,
  usesTone,
  type AssistantTask,
} from '../../lib/assistant'
import type { AssistantTone } from '../../lib/assistantTypes'
import { openCaptures } from '../../lib/assistantDrafts'
import { documentsForWorkspace } from '../../lib/documents'
import { PageHeader } from '../../components/panels/PageHeader'
import { AssistantMetricsGrid } from './AssistantMetricsGrid'
import { AssistantContextPanel, AssistantDraftPanel } from './AssistantPreviewPanels'
import { AssistantSettingsPanel } from './AssistantSettingsPanel'
import { useTransientText } from '../../lib/transientText'

export function AssistantView({
  workspace,
  data,
  onOpenCaptureInbox,
  onOpenMissingInfo,
  onOpenDocumentGenerator,
}: {
  workspace: Workspace
  data: LocalFirstData
  onOpenCaptureInbox: () => void
  onOpenMissingInfo: () => void
  onOpenDocumentGenerator: () => void
}) {
  const [task, setTask] = useState<AssistantTask>('workspace_health_summary')
  const [captureId, setCaptureId] = useState('')
  const [documentId, setDocumentId] = useState('')
  const [tone, setTone] = useState<AssistantTone>('internal')
  const [copyStatus, showCopyStatus] = useTransientText()
  const captures = openCaptures(data.captureNotes).filter((note) => note.workspaceId === workspace.id)
  const selectedCaptureId = task === 'capture_to_known_issue' ? captureId || captures[0]?.id : undefined
  const documents = task === 'document_tone_rewrite' ? documentsForWorkspace(data, workspace.id) : []
  const options = { task, includeCaptureId: selectedCaptureId, documentId: documentId || documents[0]?.id, tone: usesTone(task) ? tone : undefined }
  const context = buildAssistantPromptContext(data, workspace.id, options)
  const draft = buildAssistantDraft(data, workspace.id, options)
  const summary = useMemo(() => buildAssistantWorkspaceSummary(data, workspace.id), [data, workspace.id])
  const contextJson = JSON.stringify(context, null, 2)

  const copyDraft = () => {
    if (!navigator.clipboard?.writeText) {
      showCopyStatus('Clipboard unavailable')
      return
    }
    void navigator.clipboard.writeText(draft.markdown).then(() => showCopyStatus('Draft copied'), () => showCopyStatus('Clipboard blocked'))
  }

  return (
    <section>
      <PageHeader
        title="Local Assistant"
        description={`Drafts made by fixed rules from the records of ${workspace.name}. This is not an AI model: nothing leaves this browser and nothing is changed for you.`}
      />

      <AssistantMetricsGrid counts={summary.counts} />

      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <AssistantSettingsPanel
          workspace={workspace}
          task={task}
          captures={captures}
          selectedCaptureId={selectedCaptureId}
          tone={usesTone(task) ? tone : undefined}
          documents={documents}
          selectedDocumentId={options.documentId}
          redactionCount={new Set([...context.redactions, ...draft.redactions]).size}
          excluded={context.excluded}
          onTaskChange={setTask}
          onCaptureChange={setCaptureId}
          onToneChange={setTone}
          onDocumentChange={setDocumentId}
          onOpenCaptureInbox={onOpenCaptureInbox}
          onOpenMissingInfo={onOpenMissingInfo}
          onOpenDocumentGenerator={onOpenDocumentGenerator}
        />

        <div className="grid min-w-0 gap-5">
          <AssistantDraftPanel markdown={draft.markdown} nextAction={draft.nextAction} copyStatus={copyStatus} onCopyDraft={copyDraft} />
          <AssistantContextPanel contextJson={contextJson} />
        </div>
      </div>
    </section>
  )
}
