import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createSeedData } from '../../lib/repositorySeed'
import { scopeWorkspaceData } from '../../lib/workspaceDataScope'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { LocalFirstData } from '../../types/dataContracts'
import type { EditorState } from '../../types/editorContracts'
import { EntityEditorModal } from './EntityEditorModal'
import type { EntityEditorModalProps } from './editorModalTypes'

const seed = createSeedData()
const second = <T extends { id: string; workspaceId: string }>(items: T[], id: string) => [...items, { ...items.find((item) => item.workspaceId === 'ws-acme')!, id, name: id }]
const several: LocalFirstData = {
  ...seed,
  sites: second(seed.sites, 'second-site'),
  locations: second(seed.locations, 'second-location'),
  vendors: second(seed.vendors, 'second-vendor'),
  racks: second(seed.racks, 'second-rack'),
}
const one = <T extends { workspaceId: string }>(items: T[]) => [items.find((item) => item.workspaceId === 'ws-acme')!]
const single: LocalFirstData = { ...seed, sites: one(seed.sites), locations: one(seed.locations), vendors: one(seed.vendors), racks: one(seed.racks) }

/** The value each select of the editor starts with. */
function startValues(data: LocalFirstData, editor: EditorState) {
  const props = { editor, workspace: data.workspaces[0], data, scoped: scopeWorkspaceData(data, 'ws-acme') as unknown as ScopedWorkspaceData, onClose: () => undefined } as EntityEditorModalProps
  const html = renderToStaticMarkup(<EntityEditorModal {...props} />)
  return [...html.matchAll(/<option[^>]*value="([^"]*)"[^>]*selected=""/g)].map((match) => match[1])
}

describe('a new record in the editor', () => {
  const cases: Array<[EditorState['type'], Array<'sites' | 'locations' | 'vendors' | 'racks'>]> = [
    ['license', ['vendors']],
    ['contract', ['vendors']],
    ['networkObject', ['sites']],
    ['rack', ['sites', 'locations']],
    ['rackUnit', ['racks']],
  ]

  it.each(cases)('%s: picks no link when there are several to choose from', (type, collections) => {
    const values = startValues(several, { type, mode: 'create' } as EditorState)
    for (const name of collections) expect(values.filter((value) => several[name].some((item) => item.id === value))).toEqual([])
  })

  it.each(cases)('%s: takes the only one there is', (type, collections) => {
    const values = startValues(single, { type, mode: 'create' } as EditorState)
    for (const name of collections) expect(values).toContain(single[name][0].id)
  })

  it('puts a rack unit in the rack it was added from', () => {
    expect(startValues(several, { type: 'rackUnit', mode: 'create', rackId: 'second-rack' })).toContain('second-rack')
  })
})
