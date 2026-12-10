import type { CaptureNote } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { buildWorkspaceHealthReport } from './reports'
import { buildMissingInformation } from './workspaceMissingInformation'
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
  tone?: 'internal' | 'customer-facing' | 'handover' | 'executive summary'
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

export type AssistantWorkspaceSummary = {
  workspaceId: string
  workspaceName: string
  counts: {
    assets: number
    services: number
    procedures: number
    knownIssues: number
    captures: number
    missingInfo: number
    reviewActions: number
  }
  nextActions: string[]
}

const secretPatterns: Array<[string, RegExp]> = [
  ['api key', /\b(api\s*key|apikey)\s*[:=]\s*([^\s,;]+)/gi],
  ['token', /\b(token|bearer)\s*[:=]?\s+([^\s,;]+)/gi],
  ['password', /\b(password|passphrase)\s*[:=]\s*([^\s,;]+)/gi],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gi],
  ['license key', /\b(license\s*key)\s*[:=]\s*([^\s,;]+)/gi],
]

export function redactAssistantText(input: string): { text: string; redactions: string[] } {
  let text = input
  const redactions: string[] = []
  for (const [label, pattern] of secretPatterns) {
    text = text.replace(pattern, () => {
      if (!redactions.includes(label)) redactions.push(label)
      return `[redacted ${label}]`
    })
  }
  return { text, redactions }
}

export function buildAssistantPromptContext(data: LocalFirstData, workspaceId: string, options: AssistantContextOptions, now = new Date().toISOString()): AssistantPromptContext {
  const workspace = data.workspaces.find((item) => item.id === workspaceId)
  if (!workspace) throw new Error('Workspace not found')

  const captures = (options.includeCaptureId
    ? data.captureNotes.filter((note) => note.id === options.includeCaptureId)
    : data.captureNotes.filter((note) => note.workspaceId === workspaceId && !note.archivedAt && note.status !== 'processed' && note.status !== 'dismissed').slice(0, 5))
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
        title: redact(note.title || captureTitle(note)),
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
  const captures = data.captureNotes.filter((note) => note.workspaceId === workspaceId && !note.archivedAt && note.status !== 'processed' && note.status !== 'dismissed')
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
      reviewActions: health.sections.find((section) => section.id === 'review')?.summary.match(/\d+/)?.[0]
        ? Number(health.sections.find((section) => section.id === 'review')?.summary.match(/\d+/)?.[0])
        : 0,
    },
    nextActions: health.topActions.map((action) => redactAssistantText(action).text),
  }
}

export function buildAssistantDraft(data: LocalFirstData, workspaceId: string, options: AssistantContextOptions, now = new Date().toISOString()): AssistantDraft {
  const context = buildAssistantPromptContext(data, workspaceId, options, now)
  const capture = context.records.captures[0]
  if (options.task === 'capture_to_known_issue' && capture) {
    return {
      mode: 'local deterministic draft',
      task: options.task,
      title: `Known issue draft - ${capture.title}`,
      markdown: [
        '# Local assistant draft',
        '',
        'Mode: local deterministic draft',
        `Workspace: ${context.workspace.name}`,
        `Scope: ${context.scope}`,
        'Provider: none',
        'Human review required before saving.',
        '',
        '## Suggested known issue',
        '',
        `Title: ${capture.title}`,
        '',
        'Symptoms:',
        `- ${capture.rawText}`,
        '',
        'Impact:',
        '- Confirm business impact with support or the customer contact.',
        '',
        'Suggested action:',
        '- Link the affected asset/service and document workaround, permanent fix and related procedures.',
      ].join('\n'),
      redactions: context.redactions,
      nextAction: 'Review the draft, then create or update a known issue manually.',
    }
  }

  return {
    mode: 'local deterministic draft',
    task: options.task,
    title: `${labelForTask(options.task)} - ${context.workspace.name}`,
    markdown: [
      '# Local assistant draft',
      '',
      'Mode: local deterministic draft',
      `Workspace: ${context.workspace.name}`,
      `Scope: ${context.scope}`,
      'Provider: none',
      'Human review required before saving.',
      '',
      '## Summary',
      '',
      ...context.summary.nextActions.map((action) => `- ${action}`),
      '',
      '## Counts',
      '',
      `- Assets: ${context.summary.counts.assets}`,
      `- Services: ${context.summary.counts.services}`,
      `- Procedures: ${context.summary.counts.procedures}`,
      `- Missing information: ${context.summary.counts.missingInfo}`,
      `- Open captures: ${context.summary.counts.captures}`,
    ].join('\n'),
    redactions: context.redactions,
    nextAction: 'Copy this local draft or open the related InfraBinder module to apply changes manually.',
  }
}

function labelForTask(task: AssistantTask) {
  if (task === 'missing_field_suggestions') return 'Missing field suggestions'
  if (task === 'workspace_health_summary') return 'Workspace health summary'
  if (task === 'document_tone_rewrite') return 'Document tone rewrite outline'
  if (task === 'procedure_improvement') return 'Procedure improvement suggestions'
  if (task === 'import_note_classification') return 'Import note classification outline'
  return 'Capture draft'
}

function captureTitle(note: Pick<CaptureNote, 'title' | 'rawText'>) {
  return note.title?.trim() || note.rawText.split(/[.!?\n]/)[0]?.trim().slice(0, 80) || 'Captured note'
}
