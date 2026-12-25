import type { CommandSnippet, CommandSnippetPlatform, CommandSnippetRiskLevel } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { filterWorkspaceRelationIds, type FormValidationResult } from './forms'
import { linkedNames } from './markdownFormat'
import { containsSecretValue } from './secretPatterns'

export const commandSnippetPlatforms: CommandSnippetPlatform[] = ['windows', 'powershell', 'linux', 'docker', 'network', 'dns', 'ad', 'other']
export const commandSnippetRiskLevels: CommandSnippetRiskLevel[] = ['low', 'medium', 'high']

export function normalizeCommandSnippet(snippet: CommandSnippet, now = new Date().toISOString()): CommandSnippet {
  return {
    ...snippet,
    title: snippet.title ?? '',
    platform: commandSnippetPlatforms.includes(snippet.platform) ? snippet.platform : 'other',
    command: snippet.command ?? '',
    description: snippet.description ?? '',
    riskLevel: commandSnippetRiskLevels.includes(snippet.riskLevel) ? snippet.riskLevel : 'medium',
    relatedProcedureIds: snippet.relatedProcedureIds ?? [],
    relatedServiceIds: snippet.relatedServiceIds ?? [],
    tagIds: snippet.tagIds ?? [],
    createdAt: snippet.createdAt ?? now,
    updatedAt: snippet.updatedAt ?? snippet.createdAt ?? now,
  }
}

export function validateCommandSnippetDraft(
  draft: Partial<CommandSnippet>,
  data: LocalFirstData,
  workspaceId: string,
): FormValidationResult<Partial<CommandSnippet>> {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}
  if (!draft.title?.trim()) errors.title = 'Command title is required.'
  if (!draft.command?.trim()) errors.command = 'Command text is required.'
  if (!workspaceId.trim()) errors.workspaceId = 'Workspace is required.'
  addSecretError(errors, 'title', draft.title)
  addSecretError(errors, 'command', draft.command)
  addSecretError(errors, 'description', draft.description)
  if (draft.title?.trim() && data.commandSnippets.some((item) =>
    item.workspaceId === workspaceId
    && item.id !== draft.id
    && !item.archivedAt
    && item.title.trim().toLowerCase() === draft.title?.trim().toLowerCase()
  )) {
    warnings.title = 'Command snippet title already exists in this workspace.'
  }

  return {
    value: {
      ...draft,
      workspaceId,
      platform: commandSnippetPlatforms.includes(draft.platform ?? 'other') ? draft.platform : 'other',
      riskLevel: commandSnippetRiskLevels.includes(draft.riskLevel ?? 'medium') ? draft.riskLevel : 'medium',
      relatedProcedureIds: filterWorkspaceRelationIds(draft.relatedProcedureIds, data.procedures, workspaceId),
      relatedServiceIds: filterWorkspaceRelationIds(draft.relatedServiceIds, data.services, workspaceId),
      tagIds: filterWorkspaceRelationIds(draft.tagIds, data.tags, workspaceId),
    },
    errors,
    warnings,
  }
}

export function filterCommandSnippetsForWorkspace(data: Pick<LocalFirstData, 'commandSnippets'>, workspaceId: string, includeArchived = false) {
  return data.commandSnippets.filter((snippet) => snippet.workspaceId === workspaceId && (includeArchived || !snippet.archivedAt))
}

export function buildCommandSnippetMarkdown(data: LocalFirstData, snippet: CommandSnippet, generatedAt = new Date().toISOString()) {
  const workspace = data.workspaces.find((item) => item.id === snippet.workspaceId)
  const procedures = linkedNames(snippet.relatedProcedureIds, data.procedures, 'None')
  const services = linkedNames(snippet.relatedServiceIds, data.services, 'None')
  const tagNames = linkedNames(snippet.tagIds, data.tags, 'None')
  return [
    `# Command Snippet: ${snippet.title}`,
    '',
    `- Workspace: ${workspace?.name ?? snippet.workspaceId}`,
    `- Scope: ${workspace?.name ?? snippet.workspaceId} only`,
    `- Generated at: ${generatedAt}`,
    '- Data source: local-first browser data',
    '- Execution policy: Copy only. InfraBinder does not run commands, connect to hosts or open remote sessions.',
    `- Platform: ${snippet.platform}`,
    `- Risk level: ${snippet.riskLevel}`,
    `- Tags: ${tagNames}`,
    `- Related procedures: ${procedures}`,
    `- Related services: ${services}`,
    '',
    '## Description',
    snippet.description || 'No description documented.',
    '',
    highRiskWarning(snippet),
    '## Command',
    `\`\`\`${snippet.platform === 'powershell' ? 'powershell' : snippet.platform === 'linux' ? 'bash' : snippet.platform === 'docker' ? 'bash' : ''}`,
    snippet.command,
    '```',
  ].filter(Boolean).join('\n')
}

export function commandSnippetList(data: LocalFirstData, snippets: CommandSnippet[] = data.commandSnippets) {
  return snippets.map((snippet) => [
    `## ${snippet.title}`,
    `- Platform: ${snippet.platform}`,
    `- Risk level: ${snippet.riskLevel}`,
    `- Tags: ${linkedNames(snippet.tagIds, data.tags, 'None')}`,
    `- Related procedures: ${linkedNames(snippet.relatedProcedureIds, data.procedures, 'None')}`,
    `- Related services: ${linkedNames(snippet.relatedServiceIds, data.services, 'None')}`,
    `- Copy only: no remote execution is performed by InfraBinder.`,
    `- Description: ${snippet.description || 'Not documented'}`,
    '',
    '```',
    snippet.command,
    '```',
  ].join('\n')).join('\n\n') || '- No command snippets documented.'
}

function addSecretError(errors: Record<string, string>, field: string, value: unknown) {
  if (containsSecretValue(value)) {
    errors[field] = 'Do not store passwords, secrets, tokens, API keys, private keys or license keys in command snippets.'
  }
}

function highRiskWarning(snippet: CommandSnippet) {
  if (snippet.riskLevel !== 'high') return ''
  return [
    '## High risk warning',
    'Review this command carefully before copying. High risk snippets can affect production systems if pasted into an administrative shell.',
    '',
  ].join('\n')
}
