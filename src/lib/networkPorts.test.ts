import { describe, expect, it } from 'vitest'
import type { NetworkObject } from '../types'
import { buildPatchPanelMapping, buildSwitchPortMatrix, connectedPort, exportSwitchPortMatrixCsv, syncPortLinks, validateNetworkObjectDraft } from './network'
import { createSeedData } from './repositorySeed'

function item(id: string, networkType: NetworkObject['networkType'], patch: Partial<NetworkObject> = {}): NetworkObject {
  return {
    id, workspaceId: 'ws-acme', name: id, networkType, status: 'active', description: '', notes: '', linkedAssetIds: ['ast-acme-ap02'],
    linkedServiceIds: [], linkedLocationIds: ['loc-acme-wh-zonec'], linkedVendorIds: [], linkedContractIds: [], linkedKnownIssueIds: [], ...patch,
  }
}

const equipment = [item('panel', 'patch_panel'), item('switch', 'switch')]
const patchPort = (patch: Partial<NetworkObject> = {}) => item('pp-1', 'patch_port', { portLabel: 'PP-1', parentNetworkObjectId: 'panel', ...patch })
const switchPort = (patch: Partial<NetworkObject> = {}) => item('sw-1', 'switch_port', { portLabel: '1', parentNetworkObjectId: 'switch', ...patch })
const seed = (ports: NetworkObject[]) => createSeedData({ networkObjects: [...equipment, ...ports] })

describe('documented cable links', () => {
  it('never guesses a cable from a shared room or device', () => {
    const data = seed([patchPort(), switchPort()])
    const [patchRow] = buildPatchPanelMapping(data, 'ws-acme').rows
    const [switchRow] = buildSwitchPortMatrix(data, 'ws-acme').rows

    expect(patchRow).toMatchObject({ switchPortId: '', switchName: 'Not documented', switchPortLabel: 'Not documented' })
    expect(patchRow.missingInfo).toContain('Linked switch port')
    expect(switchRow.patchPanelName).toBe('')
    expect(exportSwitchPortMatrixCsv(data, 'ws-acme')).toContain('switch,1,active,,Not documented,')
  })

  it.each([
    ['the patch port', [patchPort({ connectedNetworkObjectId: 'sw-1' }), switchPort()]],
    ['the switch port', [patchPort(), switchPort({ connectedNetworkObjectId: 'pp-1' })]],
  ])('reads the link from both ends when %s records it', (_label, ports) => {
    const data = seed(ports)

    expect(buildPatchPanelMapping(data, 'ws-acme').rows[0]).toMatchObject({ switchPortId: 'sw-1', switchName: 'switch', switchPortLabel: '1', missingInfo: [] })
    expect(buildSwitchPortMatrix(data, 'ws-acme').rows[0]).toMatchObject({ patchPanelName: 'panel', patchPortLabel: 'PP-1' })
    expect(connectedPort(data.networkObjects, data.networkObjects.find((port) => port.id === 'sw-1')!)?.id).toBe('pp-1')
  })

  it('only links ports of the same workspace and warns when the far end is taken', () => {
    const data = seed([patchPort({ connectedNetworkObjectId: 'sw-1' }), switchPort(), item('foreign', 'switch_port', { workspaceId: 'ws-nova' })])
    const draft = (connectedNetworkObjectId: string) => validateNetworkObjectDraft(item('pp-2', 'patch_port', { connectedNetworkObjectId }), data, 'ws-acme')

    expect(draft('foreign').value.connectedNetworkObjectId).toBe('')
    expect(draft('switch').value.connectedNetworkObjectId).toBe('')
    expect(draft('sw-1').value.connectedNetworkObjectId).toBe('sw-1')
    expect(draft('sw-1').warnings.connectedNetworkObjectId).toContain('pp-1')
  })

  it('drops the link when the record is no longer a port', () => {
    const data = seed([switchPort()])
    expect(validateNetworkObjectDraft(item('x', 'vlan', { connectedNetworkObjectId: 'sw-1' }), data, 'ws-acme').value.connectedNetworkObjectId).toBe('')
  })

  it('releases the old end when a cable is moved or removed', () => {
    const ports = [patchPort({ connectedNetworkObjectId: 'sw-1' }), switchPort(), item('sw-2', 'switch_port')]
    const removed = syncPortLinks(ports, switchPort({ connectedNetworkObjectId: '' }))
    const moved = syncPortLinks(ports, item('sw-2', 'switch_port', { connectedNetworkObjectId: 'pp-1' }))

    expect(removed.find((port) => port.id === 'pp-1')?.connectedNetworkObjectId).toBe('')
    expect(moved.find((port) => port.id === 'pp-1')?.connectedNetworkObjectId).toBe('')
    expect(syncPortLinks(ports, patchPort({ connectedNetworkObjectId: 'sw-1' }))).toEqual(ports)
  })
})
