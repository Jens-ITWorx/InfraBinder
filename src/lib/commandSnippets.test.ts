import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  buildCommandSnippetMarkdown,
  filterCommandSnippetsForWorkspace,
  normalizeCommandSnippet,
  validateCommandSnippetDraft,
} from './commandSnippets'
import type { CommandSnippet } from '../types'

const baseSnippet: CommandSnippet = {
  id: 'cmd-acme-dns',
  workspaceId: 'ws-acme',
  title: 'Flush DNS cache',
  platform: 'powershell',
  command: 'Clear-DnsClientCache',
  description: 'Clear the local Windows DNS resolver cache during name-resolution troubleshooting.',
  riskLevel: 'low',
  relatedProcedureIds: ['proc-acme-prn-reset'],
  relatedServiceIds: ['svc-printing'],
  tagIds: [],
  createdAt: '2026-06-28T08:00:00.000Z',
  updatedAt: '2026-06-28T08:00:00.000Z',
}

describe('command snippets', () => {
  it('normalizes command snippets with safe defaults', () => {
    const normalized = normalizeCommandSnippet({
      id: 'cmd-minimal',
      workspaceId: 'ws-acme',
      title: 'Docker status',
      command: 'docker ps',
    } as CommandSnippet, '2026-06-28T08:00:00.000Z')

    expect(normalized.platform).toBe('other')
    expect(normalized.riskLevel).toBe('medium')
    expect(normalized.relatedProcedureIds).toEqual([])
    expect(normalized.createdAt).toBe('2026-06-28T08:00:00.000Z')
  })

  it('validates required fields, scoped relations and secret-like text', () => {
    const data = createSeedData({ commandSnippets: [baseSnippet] })
    const result = validateCommandSnippetDraft({
      ...baseSnippet,
      id: 'cmd-new',
      title: 'Flush DNS cache',
      command: 'echo password=not-allowed',
      relatedProcedureIds: ['proc-acme-prn-reset', 'proc-nova-mfa-reset'],
    }, data, 'ws-acme')

    expect(result.errors.command).toContain('Do not store passwords')
    expect(result.warnings.title).toContain('already exists')
    expect(result.value.relatedProcedureIds).toEqual(['proc-acme-prn-reset'])
  })

  it('filters command snippets by workspace and archive state', () => {
    const acmeArchived = { ...baseSnippet, id: 'cmd-archived', archivedAt: '2026-06-28T09:00:00.000Z' }
    const nova = { ...baseSnippet, id: 'cmd-nova', workspaceId: 'ws-nova' }
    const data = createSeedData({ commandSnippets: [baseSnippet, acmeArchived, nova] })

    expect(filterCommandSnippetsForWorkspace(data, 'ws-acme').map((item) => item.id)).toEqual(['cmd-acme-dns'])
    expect(filterCommandSnippetsForWorkspace(data, 'ws-acme', true).map((item) => item.id)).toEqual(['cmd-acme-dns', 'cmd-archived'])
  })

  it('exports copy-only Markdown with risk and relation metadata', () => {
    const data = createSeedData({ commandSnippets: [baseSnippet] })
    const markdown = buildCommandSnippetMarkdown(data, baseSnippet, '2026-06-28T10:00:00.000Z')

    expect(markdown).toContain('# Command Snippet: Flush DNS cache')
    expect(markdown).toContain('Copy only')
    expect(markdown).toContain('Risk level: low')
    expect(markdown).toContain('```powershell')
    expect(markdown).toContain('Clear-DnsClientCache')
  })
})
