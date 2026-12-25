import { describe, expect, it } from 'vitest'
import type { Template, TemplateType } from '../types'
import { createSeedData } from './repositorySeed'
import { applyTemplateToWorkspace, buildCustomTemplate, createWorkspaceFromStarterTemplate, describeTemplateResult, importTemplatesJson, previewTemplateApplication, validateTemplateDraft } from './templates'

const at = '2026-07-01T08:00:00.000Z'
const custom = (templateType: TemplateType, body: string, name = 'Barcode scanner') => buildCustomTemplate({ templateType, name, description: '', category: 'Custom', tags: '', body }, at)
const withTemplate = (template: Template) => {
  const seed = createSeedData()
  return { ...seed, templates: [template, ...seed.templates] }
}

describe('asset type templates', () => {
  it('creates an asset of that type with the fields to document', () => {
    const result = applyTemplateToWorkspace(createSeedData(), 'tpl-asset-laptop', 'ws-acme', at)
    const [asset] = result.created.assets
    expect(result.data.assets).toContain(asset)
    expect(asset).toMatchObject({ workspaceId: 'ws-acme', assetType: 'Laptop', status: 'stock', serialNumber: '', reviewStatus: 'needs_review' })
    for (const field of ['serial number', 'assigned user', 'warranty']) expect(asset.notes).toContain(field)
    expect(describeTemplateResult(result, 'ACME Logistics')).toBe('Created in ACME Logistics: asset "New Laptop"')
  })

  it('gives a second draft its own name and id', () => {
    const first = applyTemplateToWorkspace(createSeedData(), 'tpl-asset-laptop', 'ws-acme', at)
    const second = applyTemplateToWorkspace(first.data, 'tpl-asset-laptop', 'ws-acme', at)
    expect(second.created.assets[0].name).toBe('New Laptop 2')
    expect(second.created.assets[0].id).not.toBe(first.created.assets[0].id)
  })

  it('keeps what was typed in a custom template', () => {
    const template = custom('asset_type', 'Warranty end\nCharging dock')
    expect(applyTemplateToWorkspace(withTemplate(template), template.id, 'ws-acme', at).created.assets[0].notes).toContain('Charging dock')
  })
})

describe('review policy templates', () => {
  it('sets the interval on the chosen record types of this workspace only', () => {
    const seed = createSeedData()
    const reviewed = '2026-06-01T08:00:00.000Z'
    const data = { ...seed, services: seed.services.map((item) => ({ ...item, lastReviewedAt: reviewed, updatedAt: '2026-05-01T08:00:00.000Z' })) }
    const result = applyTemplateToWorkspace(data, 'tpl-review-quarterly', 'ws-acme', at)
    const own = result.data.services.filter((item) => item.workspaceId === 'ws-acme')
    expect(own.length).toBeGreaterThan(0)
    // The review itself still counts: setting an interval is not a change of the documentation.
    expect(own.every((item) => item.reviewIntervalDays === 60 && item.nextReviewAt === '2026-07-31T08:00:00.000Z' && item.updatedAt === '2026-05-01T08:00:00.000Z')).toBe(true)
    expect(result.data.workspaces.find((item) => item.id === 'ws-acme')?.reviewIntervalDays).toBe(90)
    expect(result.data.assets).toEqual(data.assets)
    expect(result.data.services.filter((item) => item.workspaceId !== 'ws-acme')).toEqual(data.services.filter((item) => item.workspaceId !== 'ws-acme'))
    expect(describeTemplateResult(result, 'ACME Logistics')).toMatch(/^Review interval set on \d+ records in ACME Logistics$/)
  })

  it('reads the intervals from a custom template and refuses text it cannot read', () => {
    expect(custom('review_policy', 'service: 30\nAsset: 120').content.reviewPolicy).toEqual({ service: 30, asset: 120 })
    expect(() => custom('review_policy', 'every now and then')).toThrow(/service: 60/)
    expect(() => custom('review_policy', 'service: 0')).toThrow(/service: 60/)
    expect(() => custom('review_policy', '')).toThrow(/service: 60/)
  })
})

describe('other custom templates', () => {
  it('turns the typed lines of a workspace starter into its contents', () => {
    const template = custom('workspace_starter', 'For small offices\nService: Backups - nightly copies\nProcedure: Restore test\nNetwork: Office LAN', 'Office')
    const result = createWorkspaceFromStarterTemplate(withTemplate(template), template.id, 'Office one', at)
    expect(result.workspace.description).toBe('For small offices')
    expect(result.created.services[0]).toMatchObject({ name: 'Backups', purpose: 'nightly copies', reviewIntervalDays: 60 })
    expect(result.created.procedures.map((item) => item.title)).toEqual(['Restore test'])
    expect(result.created.networkObjects.map((item) => item.name)).toEqual(['Office LAN'])
    expect(previewTemplateApplication(template)).toEqual(['1 services', '1 procedures', '1 network objects'])
  })

  it('selects the typed sections of a documentation pack', () => {
    expect(custom('documentation_pack', 'Assets\nknown issues').content.documentationPack).toMatchObject({ includeAssets: true, includeKnownIssues: true, includeServices: false, includeNetwork: false })
    expect(Object.values(custom('documentation_pack', '').content.documentationPack ?? {}).every(Boolean)).toBe(true)
    expect(() => custom('documentation_pack', 'Coffee machine')).toThrow(/Coffee machine/)
  })
})

describe('honest results', () => {
  it('says so when nothing was created and leaves no trace of it', () => {
    const data = createSeedData()
    const first = applyTemplateToWorkspace(data, 'tpl-service-monitoring', 'ws-acme', at)
    const again = applyTemplateToWorkspace(first.data, 'tpl-service-monitoring', 'ws-acme', at)
    expect(describeTemplateResult(first, 'ACME Logistics')).toBe('Created in ACME Logistics: service "Monitoring"')
    expect(describeTemplateResult(again, 'ACME Logistics')).toBe('Nothing was created. Service "Monitoring" already exists in this workspace.')
    expect(again.data.auditEvents).toBe(first.data.auditEvents)
    expect(first.data.auditEvents[0].summary).toContain('Template Monitoring applied')
  })

  it('refuses a template without usable content', () => {
    expect(validateTemplateDraft({ templateType: 'review_policy', name: 'Empty', category: 'x', content: {}, noCustomerData: true }).errors).toContain('This template has no content for its type.')
  })

  it('accepts templates that talk about passwords and rejects real secret values', () => {
    const template = custom('procedure', 'Open the password reset page\nAsk the user to sign in', 'Password reset')
    expect(validateTemplateDraft(template).warnings).toEqual([])
    const secret = { ...template, id: 'tpl-secret', description: 'Admin password: Winter2026!' }
    const result = importTemplatesJson(createSeedData(), { templates: [template, secret] }, at)
    expect(result.imported.map((item) => item.id)).toEqual([template.id])
    expect(result.rejected).toEqual(['tpl-secret'])
  })
})
