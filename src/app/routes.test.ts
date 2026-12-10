import { describe, expect, it } from 'vitest'
import { buildAppPath, parseAppRoute, parseObjectFocus } from './routes'

describe('application routes', () => {
  it('round-trips workspace modules', () => {
    const path = buildAppPath('ws-acme', 'network')
    expect(path).toBe('/w/ws-acme/network')
    expect(parseAppRoute(path)).toEqual({ workspaceId: 'ws-acme', view: 'network' })
  })

  it('keeps global views outside workspace routes', () => {
    expect(buildAppPath('ws-acme', 'settings')).toBe('/settings')
    expect(parseAppRoute('/settings')).toEqual({ workspaceId: 'ws-acme', view: 'settings' })
  })

  it('falls back safely for unknown routes', () => {
    expect(parseAppRoute('/does-not-exist').view).toBe('not-found')
    expect(parseAppRoute('/w/%/network').view).toBe('not-found')
    expect(parseAppRoute('/w/ws-acme/nope').view).toBe('dashboard')
  })

  it('parses shareable object focus parameters', () => {
    expect(parseObjectFocus('?type=Asset&object=asset-01')).toEqual({ objectType: 'Asset', objectId: 'asset-01' })
    expect(parseObjectFocus('?type=Asset')).toBeNull()
  })
})
