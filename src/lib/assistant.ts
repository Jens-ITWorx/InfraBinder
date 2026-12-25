import type { LocalFirstData } from '../types/dataContracts'
import { classificationDraft, healthDraft, knownIssueDraft, missingFieldsDraft, openCaptures, procedureDraft, rewriteDraft, type DraftInput } from './assistantDrafts'
import { captureTitle } from './capture'
import { buildWorkspaceHealthReport } from './reports'
import { redactSecretValues } from './secretPatterns'
import { scopeWorkspaceData } from './workspaceDataScope'
import { buildMissingInformation } from './workspaceMissingInformation'
import type { AssistantTone, AssistantWorkspaceSummary } from './assistantTypes'
import { byWorkspace } from './workspaceSelectors'

export type AssistantTask =
  | 'capture_to_known_issue'
  | 'missing_field_suggestions'
  | 'workspace_health_summary'
  | 'document_tone_rewrite'
  | 'procedure_improvement'
  | 'import_note_classification'

export type AssistantContextOptions = {
  task: AssistantTask
  includeCaptureId?: string
  /** The saved document to rewrite; the newest one when left out. */
  documentId?: string
  tone?: AssistantTone
}

export type AssistantPromptContext = {
  workspace: {
    id: string
    name: string
  }
  scope: string
  task: AssistantTask
  generatedAt: string
  redactions: string[]
  excluded: string[]
  records: {
    assets: Array<{ id: string; workspaceId: string; name: string; assetType: string; status: string; missingFields: string[] }>
    services: Array<{ id: string; workspaceId: string; name: string; criticality: string; missingFields: string[] }>
    procedures: Array<{ id: string; workspaceId: string; title: string; category: string; missingFields: string[] }>
    knownIssues: Array<{ id: string; workspaceId: string; title: string; status: string; impact: string }>
    captures: Array<{ id: string; workspaceId: string; title: string; rawText: string; status: string }>
  }
  summary: AssistantWorkspaceSummary
}

export type AssistantDraft = {
  mode: 'local deterministic draft'
  task: AssistantTask
  title: string
  markdown: string
  redactions: string[]
  nextAction: string
}

const secretLabels = ['api key', 'private key', 'license key', 'token', 'secret', 'password']

/** Replaces secret values and names the kinds that were found, so the user knows what to clean up. */
export function redactAssistantText(input: string): { text: string; redactions: string[] } {
  // Drafts are made to be copied elsewhere, so here an odd-looking word after "=" counts as a value too.
  const text = redactSecretValues(input).replace(/\b((?:api[ _-]?key|token|secret|password)\s*=\s*)(?!\[redacted\])\w+[-_]\S+/gi, '$1[redacted]')
  if (text === input) return { text, redactions: [] }
  const found = secretLabels.filter((label) => new RegExp(`${label.replace(' ', '[ _-]?')}["']?(?:\\s+(?:is|was|wordt))?\\s*[:=]?\\s*["']?\\[redacted\\]`, 'i').test(text))
  return { text, redactions: found.length ? found : ['secret value'] }
}

export function buildAssistantPromptContext(data: LocalFirstData, workspaceId: string, options: AssistantContextOptions, now = new Date().toISOString()): AssistantPromptContext {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  if (!workspace) throw new Error('Workspace not found')

  const captures = (options.includeCaptureId
    ? data.captureNotes.filter((note) => note.id === options.includeCaptureId)
    : openCaptures(data.captureNotes).filter((note) => note.workspaceId === workspaceId).slice(0, 5))
    .filter((note) => note.workspaceId === workspaceId && !note.archivedAt)

  const redactions: string[] = []
  const redact = (value: string) => {
    const result = redactAssistantText(value)
    result.redactions.forEach((item) => {
      if (!redactions.includes(item)) redactions.push(item)
    })
    return result.text
  }

  return {
    workspace: { id: workspace.id, name: workspace.name },
    scope: `${workspace.name} only`,
    task: options.task,
    generatedAt: now,
    redactions,
    excluded: ['all other workspaces', 'attachment file blobs', 'archived records by default', 'secrets and credential values'],
    records: {
      assets: byWorkspace(data.assets, workspaceId).slice(0, 10).map((asset) => ({
        id: asset.id,
        workspaceId: asset.workspaceId,
        name: redact(asset.name),
        assetType: redact(asset.assetType),
        status: redact(asset.status),
        missingFields: asset.missingFields.map(redact),
      })),
      services: byWorkspace(data.services, workspaceId).slice(0, 8).map((service) => ({
        id: service.id,
        workspaceId: service.workspaceId,
        name: redact(service.name),
        criticality: redact(service.criticality),
        missingFields: service.missingFields.map(redact),
      })),
      procedures: byWorkspace(data.procedures, workspaceId).slice(0, 8).map((procedure) => ({
        id: procedure.id,
        workspaceId: procedure.workspaceId,
        title: redact(procedure.title),
        category: redact(procedure.category),
        missingFields: procedure.missingFields.map(redact),
      })),
      knownIssues: byWorkspace(data.knownIssues, workspaceId).slice(0, 8).map((issue) => ({
        id: issue.id,
        workspaceId: issue.workspaceId,
        title: redact(issue.title),
        status: redact(issue.status),
        impact: redact(issue.impact),
      })),
      captures: captures.map((note) => ({
        id: note.id,
        workspaceId: note.workspaceId,
        title: redact(captureTitle(note)),
        rawText: redact(note.rawText),
        status: redact(note.status),
      })),
    },
    summary: buildAssistantWorkspaceSummary(data, workspaceId, now),
  }
}

export function buildAssistantWorkspaceSummary(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): AssistantWorkspaceSummary {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  if (!workspace) throw new Error('Workspace not found')

  const health = buildWorkspaceHealthReport(data, workspaceId, {}, now)
  const missing = buildMissingInformation(data, workspaceId)
  const captures = openCaptures(data.captureNotes).filter((note) => note.workspaceId === workspaceId)
  return {
    workspaceId,
    workspaceName: workspace.name,
    counts: {
      assets: byWorkspace(data.assets, workspaceId).length,
      services: byWorkspace(data.services, workspaceId).length,
      procedures: byWorkspace(data.procedures, workspaceId).length,
      knownIssues: byWorkspace(data.knownIssues, workspaceId).length,
      captures: captures.length,
      missingInfo: missing.length,
      reviewActions: health.sections.find((section) => section.id === 'review')?.count ?? 0,
    },
    nextActions: health.topActions.map((action) => redactAssistantText(action).text),
    score: health.score,
  }
}

/** A draft made by fixed rules from the records of one workspace; no model or provider is involved. */
export function buildAssistantDraft(data: LocalFirstData, workspaceId: string, options: AssistantContextOptions, now = new Date().toISOString()): AssistantDraft {
  const summary = buildAssistantWorkspaceSummary(data, workspaceId, now)
  const scoped = scopeWorkspaceData(data, workspaceId)
  const tone = options.tone ?? 'internal'
  const input: DraftInput = { data: scoped, workspaceId, workspaceName: summary.workspaceName, summary, tone }
  const draft = buildTask(input, options)
  // Text for people outside the team must be ready to send, so it carries no notes about the tool.
  const isForOthers = usesTone(options.task) && tone !== 'internal' && tone !== 'handover'
  const details = isForOthers ? [] : [
    '# Local assistant draft',
    '',
    'Mode: local deterministic draft',
    `Workspace: ${summary.workspaceName}`,
    `Scope: ${summary.workspaceName} only`,
    'Provider: none',
    'Human review required before saving.',
    '',
  ]
  const markdown = redactAssistantText([...details, ...draft.lines].join('\n'))
  return {
    mode: 'local deterministic draft',
    task: options.task,
    title: redactAssistantText(draft.title).text,
    markdown: markdown.text,
    redactions: markdown.redactions,
    nextAction: draft.nextAction,
  }
}

export const usesTone = (task: AssistantTask) => task === 'workspace_health_summary' || task === 'document_tone_rewrite'

function buildTask(input: DraftInput, options: AssistantContextOptions) {
  switch (options.task) {
    case 'workspace_health_summary': return healthDraft(input)
    case 'missing_field_suggestions': return missingFieldsDraft(input)
    case 'procedure_improvement': return procedureDraft(input)
    case 'import_note_classification': return classificationDraft(input)
    case 'document_tone_rewrite': return rewriteDraft(input, options.documentId)
    case 'capture_to_known_issue': {
      const notes = input.data.captureNotes.filter((note) => !note.archivedAt)
      return knownIssueDraft(input, options.includeCaptureId ? notes.find((note) => note.id === options.includeCaptureId) : openCaptures(notes)[0])
    }
  }
}
