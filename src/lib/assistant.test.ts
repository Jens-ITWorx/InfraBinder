import { describe, expect, it } from 'vitest'
import {
  buildAssistantDraft,
  buildAssistantPromptContext,
  buildAssistantWorkspaceSummary,
  redactAssistantText,
} from './assistant'
import type { LocalFirstData } from '../types/dataContracts'
import {
  initialAssets,
  initialCaptureNotes,
  initialContracts,
  initialDocuments,
  initialKnownIssues,
  initialLicenses,
  initialLocations,
  initialNetworkObjects,
  initialProcedures,
  initialServices,
  initialSites,
  initialTags,
  initialTemplates,
  initialUsers,
  initialVendors,
  initialWorkspaces,
} from '../data/mockData'

const data: LocalFirstData = {
  workspaces: initialWorkspaces,
  sites: initialSites,
  locations: initialLocations,
  users: initialUsers,
  assets: initialAssets,
  services: initialServices,
  procedures: initialProcedures,
  knownIssues: initialKnownIssues,
  vendors: initialVendors,
  licenses: initialLicenses,
  contracts: initialContracts,
  networkObjects: initialNetworkObjects,
  ipAddressRecords: [],
  racks: [],
  rackUnits: [],
  captureNotes: initialCaptureNotes,
  attachments: [],
  templates: initialTemplates,
  documents: initialDocuments,
  documentVersions: [],
  packExports: [],
  auditEvents: [],
  tags: initialTags,
  savedViews: [],
  procedureRuns: [],
  commandSnippets: [],
}

describe('local assistant helpers', () => {
  it('redacts secret-like values before context is shown or copied', () => {
    const result = redactAssistantText('VPN token: abc123 and api key = sk-live-test and normal note')

    expect(result.text).not.toContain('sk-live-test')
    expect(result.text).toBe('VPN token: [redacted] and api key = [redacted] and normal note')
    expect(result.redactions).toEqual(expect.arrayContaining(['token', 'api key']))
  })

  it('builds a workspace-scoped context without attachments or other workspace records', () => {
    const context = buildAssistantPromptContext(data, 'ws-acme', {
      task: 'workspace_health_summary',
      includeCaptureId: 'cap-note-1',
    })

    expect(context.workspace.id).toBe('ws-acme')
    expect(context.scope).toBe('ACME Logistics only')
    expect(context.excluded).toEqual(expect.arrayContaining(['all other workspaces', 'attachment file blobs']))
    expect(context.records.assets.every((asset) => asset.workspaceId === 'ws-acme')).toBe(true)
    expect(context.records.captures.every((note) => note.workspaceId === 'ws-acme')).toBe(true)
    expect(JSON.stringify(context)).not.toContain('Nova Accountancy')
    expect(JSON.stringify(context)).not.toContain('blobDataUrl')
  })

  it('creates deterministic drafts without mutating local data', () => {
    const before = JSON.stringify(data)
    const draft = buildAssistantDraft(data, 'ws-acme', {
      task: 'capture_to_known_issue',
      includeCaptureId: 'cap-note-1',
    })

    expect(JSON.stringify(data)).toBe(before)
    expect(draft.mode).toBe('local deterministic draft')
    expect(draft.title).toContain('Known issue draft')
    expect(draft.markdown).toContain('## Suggested known issue')
    expect(draft.markdown).toContain('Human review required')
  })

  it('summarizes workspace health with next actions from existing local signals', () => {
    const summary = buildAssistantWorkspaceSummary(data, 'ws-acme')

    expect(summary.workspaceName).toBe('ACME Logistics')
    expect(summary.counts.assets).toBeGreaterThan(0)
    expect(summary.counts.missingInfo).toBeGreaterThan(0)
    expect(summary.nextActions.length).toBeGreaterThan(0)
    expect(summary.nextActions[0]).not.toMatch(/password|secret|token|api key/i)
  })
})
