import { describe, expect, it } from 'vitest'
import { buildEntityConfirm } from './confirmActions'

describe('confirm action copy', () => {
  it('builds an archive confirmation for object flows', () => {
    const confirm = buildEntityConfirm('archive', 'Asset', 'LP-MAG-02')

    expect(confirm.title).toBe('Archive asset?')
    expect(confirm.confirmLabel).toBe('Archive asset')
    expect(confirm.cancelLabel).toBe('Cancel')
    expect(confirm.destructive).toBe(false)
    expect(confirm.message).toContain('LP-MAG-02')
  })

  it('builds a destructive delete confirmation for workspace records', () => {
    const confirm = buildEntityConfirm('delete', 'Workspace', 'ACME Logistics')

    expect(confirm.title).toBe('Delete workspace?')
    expect(confirm.confirmLabel).toBe('Delete workspace')
    expect(confirm.destructive).toBe(true)
    expect(confirm.message).toContain('all related local records')
  })

  it('names what goes along with a deleted record', () => {
    const confirm = buildEntityConfirm('delete', 'Site', 'Headquarters', ['Also deleted: 2 locations.'])
    expect(confirm.message).toContain('Also deleted: 2 locations.')
  })
})
