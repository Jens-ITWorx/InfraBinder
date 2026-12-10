import { useMemo, useState } from 'react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import {
  buildAssistantDraft,
  buildAssistantPromptContext,
  buildAssistantWorkspaceSummary,
  type AssistantTask,
} from '../../lib/assistant'
import { PageHeader } from '../../components/panels/PageHeader'
import { AssistantMetricsGrid } from './AssistantMetricsGrid'
import { AssistantContextPanel, AssistantDraftPanel } from './AssistantPreviewPanels'
import { AssistantSettingsPanel } from './AssistantSettingsPanel'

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
  const [copyStatus, setCopyStatus] = useState('')
  const captures = data.captureNotes.filter((note) => note.workspaceId === workspace.id && !note.archivedAt && note.status !== 'processed' && note.status !== 'dismissed')
  const selectedCaptureId = task === 'capture_to_known_issue' ? captureId || captures[0]?.id : undefined
  const options = { task, includeCaptureId: selectedCaptureId }
  const context = buildAssistantPromptContext(data, workspace.id, options)
  const draft = buildAssistantDraft(data, workspace.id, options)
  const summary = useMemo(() => buildAssistantWorkspaceSummary(data, workspace.id), [data, workspace.id])
  const contextJson = JSON.stringify(context, null, 2)

  const copyDraft = () => {
    if (!navigator.clipboard?.writeText) {
      setCopyStatus('Clipboard unavailable')
      window.setTimeout(() => setCopyStatus(''), 2000)
      return
    }
    void navigator.clipboard.writeText(draft.markdown).then(() => {
      setCopyStatus('Draft copied')
      window.setTimeout(() => setCopyStatus(''), 1800)
    }).catch(() => {
      setCopyStatus('Clipboard blocked')
      window.setTimeout(() => setCopyStatus(''), 2200)
    })
  }

  return (
    <section>
      <PageHeader
        title="Local Assistant"
        description={`Preview local, deterministic documentation assistance for ${workspace.name}. No provider call, no API key and no automatic data changes.`}
      />

      <AssistantMetricsGrid counts={summary.counts} />

      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <AssistantSettingsPanel
          workspace={workspace}
          task={task}
          captures={captures}
          selectedCaptureId={selectedCaptureId}
          redactionCount={context.redactions.length}
          excluded={context.excluded}
          onTaskChange={setTask}
          onCaptureChange={setCaptureId}
          onOpenCaptureInbox={onOpenCaptureInbox}
          onOpenMissingInfo={onOpenMissingInfo}
          onOpenDocumentGenerator={onOpenDocumentGenerator}
        />

        <div className="grid min-w-0 gap-5">
          <AssistantDraftPanel markdown={draft.markdown} copyStatus={copyStatus} onCopyDraft={copyDraft} />
          <AssistantContextPanel contextJson={contextJson} />
        </div>
      </div>
    </section>
  )
}
