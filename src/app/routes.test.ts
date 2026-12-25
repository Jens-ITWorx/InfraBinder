import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFakeLocalStorage } from '../lib/testing/fakeBrowserStorage'
import { buildAppPath, parseAppRoute, parseObjectFocus, rememberWorkspace } from './routes'

afterEach(() => vi.unstubAllGlobals())

describe('application routes', () => {
  it('round-trips workspace modules', () => {
    const path = buildAppPath('ws-acme', 'network')
    expect(path).toBe('/w/ws-acme/network')
    expect(parseAppRoute(path)).toEqual({ workspaceId: 'ws-acme', view: 'network' })
  })

  it('keeps global views outside workspace routes', () => {
    expect(buildAppPath('ws-acme', 'settings')).toBe('/settings')
    expect(parseAppRoute('/settings')).toEqual({ workspaceId: '', view: 'settings' })
  })

  it('opens global views with the workspace that was used last', () => {
    vi.stubGlobal('localStorage', createFakeLocalStorage().storage)
    rememberWorkspace('ws-customer')
    expect(parseAppRoute('/settings')).toEqual({ workspaceId: 'ws-customer', view: 'settings' })
    expect(parseAppRoute('/')).toEqual({ workspaceId: 'ws-customer', view: 'workspaces' })
    expect(parseAppRoute('/w/ws-nova/network').workspaceId).toBe('ws-nova')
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
