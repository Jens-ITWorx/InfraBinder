import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createSeedData } from '../../lib/repositorySeed'
import type { FieldTarget } from './FieldModeTypes'
import { SelectedFieldContextPanel } from './SelectedFieldContextPanel'

const data = createSeedData()
const render = (target: FieldTarget) => renderToStaticMarkup(
  <SelectedFieldContextPanel workspace={data.workspaces[0]} data={data} activeTarget={target} attachmentHandlers={{} as never} onCopyDocument={() => undefined} />,
)

describe('field mode details', () => {
  it('lists every step of the selected procedure', () => {
    const item = data.procedures.find((procedure) => procedure.workspaceId === 'ws-acme' && procedure.steps.length > 1)!
    const html = render({ type: 'procedure', item: { ...item, structuredSteps: undefined, steps: ['Unplug the printer', 'Wait ten seconds'] } })

    expect(html).toContain('Unplug the printer')
    expect(html).toContain('Wait ten seconds')
  })

  it('shows what stands in a location', () => {
    const asset = data.assets.find((candidate) => candidate.workspaceId === 'ws-acme' && candidate.locationId)!
    const item = data.locations.find((location) => location.id === asset.locationId)!

    expect(render({ type: 'location', item })).toContain(asset.name)
  })
})
