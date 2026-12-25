import { describe, expect, it } from 'vitest'
import { initialTemplates } from '../data/mockData'
import type { Template } from '../types'
import { renderMarkdownDocumentTemplate, validateMarkdownDocumentTemplate } from './documentTemplates'
import { exportAllData, exportWorkspaceData, importBackupPayload } from './importExport'
import { createSeedData } from './repositorySeed'
import {
  applyTemplateToWorkspace,
  createWorkspaceFromStarterTemplate,
  duplicateTemplate,
  validateTemplateDraft,
} from './templates'

describe('template library', () => {
  it('validates required fields and customer-data guardrails', () => {
    const result = validateTemplateDraft({
      templateType: 'procedure',
      name: '',
      description: `Use API key: ${'8f4a' + '91c27be3'} to sign in`,
      category: 'Support',
      version: '1.0',
      tags: [],
      content: {},
      isBuiltIn: false,
      noCustomerData: false as unknown as true,
    })

    expect(result.errors).toContain('Template name is required.')
    expect(result.errors).toContain('Templates must be marked as no-customer-data.')
    expect(result.warnings).toContain('Remove secret-like or customer-specific wording from template text.')
  })

  it('keeps built-in templates global and free of customer data', () => {
    expect(initialTemplates.length).toBeGreaterThan(20)
    expect(initialTemplates.some((template) => template.name === 'Small Business IT Workspace')).toBe(true)
    expect(initialTemplates.some((template) => template.name === 'VPN basic diagnosis')).toBe(true)
    expect(initialTemplates.some((template) => template.name === 'Microsoft 365')).toBe(true)

    initialTemplates.forEach((template) => {
      const serialized = JSON.stringify(template)
      expect(template.isBuiltIn).toBe(true)
      expect(template.noCustomerData).toBe(true)
      expect(serialized).not.toMatch(/workspaceId|ACME|Nova|CarePlus|LP-MAG-02/i)
    })
  })

  it('applies service and procedure templates to one workspace and warns on duplicates', () => {
    const seed = createSeedData()
    const first = applyTemplateToWorkspace(seed, 'tpl-service-monitoring', 'ws-acme', '2026-06-26T10:00:00.000Z')
    const second = applyTemplateToWorkspace(first.data, 'tpl-service-monitoring', 'ws-acme', '2026-06-26T10:05:00.000Z')
    const procedure = applyTemplateToWorkspace(second.data, 'tpl-proc-user-onboarding', 'ws-acme', '2026-06-26T10:10:00.000Z')

    expect(first.created.services).toHaveLength(1)
    expect(second.created.services).toHaveLength(0)
    expect(second.warnings).toContain('Service "Monitoring" already exists in this workspace.')
    expect(procedure.created.procedures).toHaveLength(1)
    expect(procedure.data.services.filter((service) => service.workspaceId === 'ws-nova' && service.name === 'Monitoring')).toHaveLength(0)
    expect(procedure.data.auditEvents.some((event) => event.summary.includes('Template User onboarding applied'))).toBe(true)
  })

  it('creates a workspace from a starter template with starter objects', () => {
    const seed = createSeedData()
    const result = createWorkspaceFromStarterTemplate(seed, 'tpl-starter-network-documentation', 'QA Network Starter', '2026-06-26T11:00:00.000Z')

    expect(result.workspace.name).toBe('QA Network Starter')
    expect(result.created.services.length).toBeGreaterThan(0)
    expect(result.created.procedures.length).toBeGreaterThan(0)
    expect(result.created.networkObjects.length).toBeGreaterThan(0)
    expect(result.data.services.every((service) => service.workspaceId !== 'ws-acme' || !result.created.services.some((created) => created.id === service.id))).toBe(true)
    expect(result.data.auditEvents.some((event) => event.summary.includes('Workspace QA Network Starter created from template'))).toBe(true)
  })

  it('duplicates built-in templates as editable custom templates', () => {
    const copy = duplicateTemplate(initialTemplates.find((template) => template.id === 'tpl-proc-user-onboarding')!, '2026-06-26T12:00:00.000Z')

    expect(copy.id).not.toBe('tpl-proc-user-onboarding')
    expect(copy.name).toBe('User onboarding copy')
    expect(copy.isBuiltIn).toBe(false)
    expect(copy.noCustomerData).toBe(true)
    expect(copy.archivedAt).toBeUndefined()
  })

  it('includes custom templates in all-data export but not workspace export', () => {
    const seed = createSeedData()
    const custom = duplicateTemplate(initialTemplates.find((template) => template.id === 'tpl-proc-printer-queue-reset')!, '2026-06-26T13:00:00.000Z')
    const data = createSeedData({ templates: [custom, ...seed.templates] })

    const all = exportAllData(data)
    const workspace = exportWorkspaceData(data, 'ws-acme')
    const imported = importBackupPayload(all)

    expect(all.data.templates.some((template) => template.id === custom.id)).toBe(true)
    expect(workspace.data.templates).toEqual([])
    expect(imported.templates.some((template) => template.id === custom.id)).toBe(true)
  })

  it('validates markdown document template placeholders and rejects script content', () => {
    const valid = validateMarkdownDocumentTemplate('# {{asset.name}}\nWorkspace: {{workspace.name}}\nIP: {{asset.ipAddress}}')
    const invalidPlaceholder = validateMarkdownDocumentTemplate('# {{asset.password}}')
    const script = validateMarkdownDocumentTemplate('# Unsafe\n<script>alert("x")</script>')

    expect(valid.errors).toEqual([])
    expect(valid.placeholders).toContain('asset.name')
    expect(invalidPlaceholder.errors).toContain('Unsupported placeholder: asset.password')
    expect(script.errors).toContain('HTML/script content is not allowed in Markdown document templates.')
  })

  it('renders markdown document templates from current workspace source data', () => {
    const seed = createSeedData()
    const template: Template = {
      id: 'tpl-md-asset',
      templateType: 'markdown_document',
      name: 'Asset quick fiche',
      description: 'Safe custom asset document.',
      category: 'Markdown Documents',
      version: '1.0',
      tags: ['document'],
      content: {
        markdownDocument: {
          body: '# {{asset.name}}\nWorkspace: {{workspace.name}}\nAsset tag: {{asset.assetTag}}\nIP: {{asset.ipAddress}}\nGenerated: {{generatedAt}}',
          supportedScopes: ['asset'],
        },
      },
      createdAt: '2026-06-27T10:00:00.000Z',
      updatedAt: '2026-06-27T10:00:00.000Z',
      isBuiltIn: false,
      noCustomerData: true,
    }
    const rendered = renderMarkdownDocumentTemplate(seed, template, {
      workspaceId: 'ws-acme',
      scope: 'asset',
      scopeId: 'ast-acme-lpmag02',
      generatedAt: '2026-06-27T10:30:00.000Z',
    })

    expect(rendered).toContain('# LP-MAG-02')
    expect(rendered).toContain('Workspace: ACME Logistics')
    expect(rendered).toContain('IP: 192.168.40.22')
    expect(rendered).toContain('Generated: 2026-06-27T10:30:00.000Z')
  })
})
