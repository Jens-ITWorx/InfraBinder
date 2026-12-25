import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { deleteRecord, deleteWorkspaceRecords, deletionConsequences } from './recordDeletion'

describe('deleting records', () => {
  const data = createSeedData()

  it('names the locations and the records that lose their link before a site is deleted', () => {
    const locations = data.locations.filter((item) => item.siteId === 'site-acme-hq').length
    const consequences = deletionConsequences(data, 'sites', 'site-acme-hq')

    expect(locations).toBeGreaterThan(0)
    expect(consequences[0]).toMatch(new RegExp(`^Also deleted: .*${locations} location`))
    expect(consequences[1]).toMatch(/^Links are removed from: .*\d+ asset/)
  })

  it('deletes the locations of a site and leaves assets in place without a site', () => {
    const next = deleteRecord(data, 'sites', 'site-acme-hq')

    expect(next.locations.some((item) => item.siteId === 'site-acme-hq')).toBe(false)
    expect(next.assets).toHaveLength(data.assets.length)
    expect(next.locations.filter((item) => item.workspaceId === 'ws-nova')).toHaveLength(data.locations.filter((item) => item.workspaceId === 'ws-nova').length)
  })

  it('names the run history before a procedure is deleted', () => {
    const run = { id: 'run-1', workspaceId: 'ws-acme', procedureId: 'proc-acme-prn-reset' } as (typeof data.procedureRuns)[number]
    const withRun = { ...data, procedureRuns: [run] }

    expect(deletionConsequences(withRun, 'procedures', 'proc-acme-prn-reset')[0]).toContain('1 procedure run')
    expect(deleteRecord(withRun, 'procedures', 'proc-acme-prn-reset').procedureRuns).toEqual([])
  })

  it('does not count the same id in another workspace', () => {
    const twin = { ...data.locations.find((item) => item.siteId === 'site-acme-hq')!, id: 'loc-twin', workspaceId: 'ws-nova' }
    const next = deleteRecord({ ...data, locations: [...data.locations, twin] }, 'sites', 'site-acme-hq')

    expect(next.locations.map((item) => item.id)).toContain('loc-twin')
  })

  it('has nothing to add for a record without dependents', () => {
    const issue = { ...data.knownIssues[0], id: 'ki-alone' }
    expect(deletionConsequences({ ...data, knownIssues: [...data.knownIssues, issue] }, 'knownIssues', 'ki-alone')).toEqual([])
  })

  it('leaves nothing of a deleted workspace behind, command snippets and procedure runs included', () => {
    const snippet = { id: 'cmd-1', workspaceId: 'ws-acme', title: 'Restart spooler' } as (typeof data.commandSnippets)[number]
    const run = { id: 'run-1', workspaceId: 'ws-acme', procedureId: 'proc-acme-prn-reset' } as (typeof data.procedureRuns)[number]
    const next = deleteWorkspaceRecords({ ...data, commandSnippets: [snippet], procedureRuns: [run] }, 'ws-acme')

    expect(JSON.stringify(next)).not.toContain('"workspaceId":"ws-acme"')
    expect(next.workspaces.map((item) => item.id)).not.toContain('ws-acme')
    expect(next.templates).toEqual(data.templates)
    expect(next.assets.length).toBeGreaterThan(0)
  })
})
