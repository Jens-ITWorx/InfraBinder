import { describe, expect, it } from 'vitest'
import { buildAttentionModel } from '../../lib/attention'
import { createSeedData } from '../../lib/repositorySeed'
import { buildRelationshipMap } from './relationshipMap'

describe('buildRelationshipMap', () => {
  const data = createSeedData()
  const now = '2026-06-01T12:00:00.000Z'

  it('gives every lens exactly the count of its attention lane', () => {
    for (const workspace of data.workspaces) {
      const attention = buildAttentionModel(data, workspace.id, {}, now)
      const map = buildRelationshipMap(data, workspace.id, attention)
      for (const lens of map.lenses) {
        const lane = attention.lanes.find((item) => item.id === lens.id)
        expect(lens.count, `${workspace.name} ${lens.id}`).toBe(lane?.count)
        expect(Object.values(lens.perNode).reduce((sum, value) => sum + (value ?? 0), 0)).toBe(lens.count)
      }
    }
  })

  it('never reports more covered records than exist downstream', () => {
    for (const workspace of data.workspaces) {
      const attention = buildAttentionModel(data, workspace.id, {}, now)
      const map = buildRelationshipMap(data, workspace.id, attention)
      for (const edge of map.edges.filter((item) => item.kind === 'link')) {
        expect(edge.covered).toBeLessThanOrEqual(edge.total)
        expect(edge.total).toBe(map.nodes[edge.to].count)
      }
    }
  })
})
