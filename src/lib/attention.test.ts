import { describe, expect, it } from 'vitest'
import { attentionCountsByView, buildAttentionModel } from './attention'
import { buildWorkspaceHealthReport, reviewFocus } from './reportWorkspaceHealth'
import { buildMissingInformation } from './workspaceMissingInformation'
import { markReviewed, type ReviewableEntity } from './lifecycle'
import { createSeedData } from './repositorySeed'

describe('buildAttentionModel', () => {
  const data = createSeedData()
  const now = '2026-06-01T12:00:00.000Z'

  it('counts each queue gap once, retaining a dedicated network lane and badge', () => {
    const model = buildAttentionModel(data, 'ws-acme', {}, now)
    const { networkGaps, missing, reviewIssues } = model.inputs
    const all = buildMissingInformation(data, 'ws-acme')
    expect(networkGaps.some((item) => item.field === 'Gateway')).toBe(true)
    expect(missing.every((item) => item.objectType !== 'Network')).toBe(true)
    expect([...missing, ...networkGaps].map((item) => item.id).sort()).toEqual(all.map((item) => item.id).sort())
    const counts = attentionCountsByView(model)
    expect(counts.network).toBe(networkGaps.length)
    expect(counts['missing-info']).toBe(all.length - networkGaps.length + reviewIssues.length)
    for (const item of reviewIssues) expect(reviewFocus(data, item.entityId)?.objectId).toBe(item.entityId)
  })

  it('scores coverage per record and scales to the eligible population', () => {
    const inputs = buildAttentionModel(data, 'ws-acme', {}, now).inputs
    const nine = inputs.reviewIssues.slice(0, 9)
    const sample = { ...inputs, reviewIssues: nine, reviewableCount: 100, networkGaps: [...inputs.networkGaps, ...inputs.networkGaps] }
    const report = buildWorkspaceHealthReport(data, 'ws-acme', {}, now, null, sample)
    expect(report.sections.find((lane) => lane.id === 'review')?.score).toBe(91)
    const baseline = buildWorkspaceHealthReport(data, 'ws-acme', {}, now)
    expect(report.sections.find((lane) => lane.id === 'network')?.score).toBe(baseline.sections.find((lane) => lane.id === 'network')?.score)
  })

  it('derives every count from the health sections so totals add up', () => {
    for (const workspace of data.workspaces) {
      const model = buildAttentionModel(data, workspace.id, {}, now)
      const report = buildWorkspaceHealthReport(data, workspace.id, {}, now)
      expect(model.lanes.map((lane) => lane.count)).toEqual(report.sections.map((section) => section.count))
      expect(model.total).toBe(model.actionableLanes.reduce((sum, lane) => sum + lane.count, 0))
      expect(model.score).toBe(report.score)
      expect(model.actionableLanes.every((lane) => lane.count > 0 && lane.severity !== 'ok' && lane.severity !== 'info')).toBe(true)
    }
  })

  it('maps lanes with findings to a calm, watch or attention state', () => {
    for (const workspace of data.workspaces) {
      const model = buildAttentionModel(data, workspace.id, {}, now)
      if (model.actionableLanes.some((lane) => lane.severity === 'critical')) expect(model.state).toBe('attention')
      else if (model.actionableLanes.length) expect(model.state).toBe('watch')
      else expect(model.state).toBe('calm')
    }
  })

  it('reaches a full review score and a calm state once every record is reviewed', () => {
    const reviewed = Object.fromEntries(Object.entries(data).map(([key, items]) => [key, key === 'workspaces'
      ? items
      : (items as Array<{ id: string }>).map((item) => ({ ...markReviewed(item as ReviewableEntity, now), missingFields: [] }))])) as unknown as typeof data
    const lane = buildAttentionModel(reviewed, 'ws-acme', {}, now).lanes.find((item) => item.id === 'review')
    expect(lane).toMatchObject({ count: 0, score: 100, severity: 'ok' })

    const small = {
      ...Object.fromEntries(Object.keys(data).map((key) => [key, []])),
      workspaces: data.workspaces.filter((item) => item.id === 'ws-acme'),
      vendors: [markReviewed({ ...data.vendors[0], workspaceId: 'ws-acme', supportEmail: 'help@example.com', accountReference: 'A-1', credentialLocation: 'Vault', notes: 'Note', linkedAssetIds: [], linkedServiceIds: ['srv'], linkedContractIds: [] }, now)],
      services: [markReviewed({ ...data.services[0], id: 'srv', workspaceId: 'ws-acme', assetIds: [], procedureIds: [], knownIssueIds: [], missingFields: [] }, now)],
    } as unknown as typeof data
    expect(buildAttentionModel(small, 'ws-acme', { lastBackupAt: now }, now)).toMatchObject({ state: 'calm', total: 0 })
  })

  it('keeps section summaries consistent with their counts', () => {
    for (const workspace of data.workspaces) {
      const report = buildWorkspaceHealthReport(data, workspace.id, {}, now)
      for (const section of report.sections.filter((item) => item.id !== 'backup' && item.id !== 'attachments')) {
        expect(section.summary.startsWith(String(section.count))).toBe(true)
      }
    }
  })
  it('splits the total over navigation targets without losing or adding findings', () => {
    for (const workspace of data.workspaces) {
      const model = buildAttentionModel(data, workspace.id, {}, now)
      const perView = Object.values(attentionCountsByView(model)).reduce((sum, value) => sum + (value ?? 0), 0)
      expect(perView).toBe(model.total)
    }
  })

  it('marks a workspace without records as empty so no health percentage is shown for it', () => {
    for (const workspace of data.workspaces) expect(buildAttentionModel(data, workspace.id, {}, now).empty).toBe(false)
    const withEmpty = { ...data, workspaces: [...data.workspaces, { ...data.workspaces[0], id: 'ws-empty-test', name: 'Empty' }] }
    expect(buildAttentionModel(withEmpty, 'ws-empty-test', {}, now).empty).toBe(true)
  })
})
