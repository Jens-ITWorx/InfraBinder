import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { buildMissingInformation } from './workspaceMissingInformation'
import {
  focusBelongsToWorkspace,
  networkTabForFocus,
  takeFocus,
  vendorTabForFocus,
  type ObjectFocus,
} from './objectFocus'

describe('object focus helpers', () => {
  it('accepts focus only when the object belongs to the active workspace', () => {
    const data = createSeedData()
    const acmeFocus: ObjectFocus = { objectType: 'Asset', objectId: 'ast-acme-lpmag02' }
    const novaFocus: ObjectFocus = { objectType: 'Asset', objectId: 'ast-nova-lap204' }

    expect(focusBelongsToWorkspace(data, 'ws-acme', acmeFocus)).toBe(true)
    expect(focusBelongsToWorkspace(data, 'ws-acme', novaFocus)).toBe(false)
  })

  it('applies a focus once, and only after its record is there', () => {
    const applied = { current: undefined as ObjectFocus | undefined }
    const focus: ObjectFocus = { objectType: 'Network', objectId: 'net-acme-vlan40' }

    expect(takeFocus(applied, focus, false)).toBe(false)
    expect(takeFocus(applied, focus, true)).toBe(true)
    expect(takeFocus(applied, focus, true)).toBe(false)
    expect(takeFocus(applied, { ...focus }, true)).toBe(true)
  })

  it('can open every record that misses information', () => {
    const data = createSeedData()
    const gaps = buildMissingInformation(data, 'ws-acme')

    expect(gaps.map((gap) => gap.field)).toContain('Rack position')
    expect(gaps.filter((gap) => !focusBelongsToWorkspace(data, 'ws-acme', gap)).map((gap) => gap.id)).toEqual([])
  })

  it('maps vendor-like focus targets to their visible tab', () => {
    expect(vendorTabForFocus({ objectType: 'Vendor', objectId: 'vendor-acme-zebra' })).toBe('vendors')
    expect(vendorTabForFocus({ objectType: 'License', objectId: 'license-acme-m365' })).toBe('licenses')
    expect(vendorTabForFocus({ objectType: 'Contract', objectId: 'contract-acme-zebra-support' })).toBe('contracts')
    expect(vendorTabForFocus({ objectType: 'Asset', objectId: 'ast-acme-lpmag02' })).toBeNull()
  })

  it('maps network focus targets to the most useful network tab', () => {
    const data = createSeedData()

    expect(networkTabForFocus(data, 'ws-acme', { objectType: 'Network', objectId: 'net-acme-vlan40' })).toBe('vlans')
    expect(networkTabForFocus(data, 'ws-acme', { objectType: 'Network', objectId: 'net-acme-swmag01-p24' })).toBe('switches')
    expect(networkTabForFocus(data, 'ws-acme', { objectType: 'Network', objectId: 'net-acme-pp-wh01' })).toBe('switches')
    expect(networkTabForFocus(data, 'ws-acme', { objectType: 'Network', objectId: 'net-acme-pp-wh01-p24' })).toBe('switches')
    expect(networkTabForFocus(data, 'ws-acme', { objectType: 'Rack', objectId: 'rack-acme-wh01' })).toBe('racks')
  })
})
