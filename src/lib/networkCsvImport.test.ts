import { describe, expect, it } from 'vitest'
import { applyNetworkCsvImport, buildNetworkCsvImportPreview, exportSwitchPortMatrixCsv } from './network'
import { createSeedData } from './repositorySeed'

describe('network CSV import', () => {
  const data = createSeedData()
  const warningsFor = (type: Parameters<typeof buildNetworkCsvImportPreview>[2], csv: string) =>
    buildNetworkCsvImportPreview(data, 'ws-acme', type, csv).rows.map((row) => row.warnings.join(' '))

  it('shows every reference and status it cannot match', () => {
    const [port] = warningsFor('switch_ports', 'switch,port,status,vlanId,asset,location,service\nSW-GONE,Gi1/0/9,blinking,3999,PRN-GONE,Nowhere,Telepathy')
    const [address] = warningsFor('ip_records', 'ipAddress,status,subnet,asset\n192.168.40.88,misplaced,10.99.0.0/24,PRN-GONE')

    expect(port).toContain('Switch "SW-GONE" is not documented')
    expect(port).toContain('Status "blinking" is not known')
    expect(port).toContain('VLAN 3999 is not documented')
    expect(port).toContain('Asset "PRN-GONE" is not documented')
    expect(port).toContain('Location "Nowhere" is not documented')
    expect(port).toContain('Service "Telepathy" is not documented')
    expect(address).toContain('Status "misplaced" is not known')
    expect(address).toContain('Subnet "10.99.0.0/24" is not documented')
    expect(address).toContain('Asset "PRN-GONE" is not documented')
  })

  it('reads a VLAN written as text and rejects text that is no VLAN', () => {
    const result = applyNetworkCsvImport(data, 'ws-acme', 'subnets', 'name;cidr;vlan\nCameras;10.60.0.0/24;VLAN 40')

    expect(result.data.networkObjects.find((item) => item.name === 'Cameras')?.vlanId).toBe(40)
    expect(warningsFor('subnets', 'name,cidr,vlan\nCameras,10.60.0.0/24,the blue one')[0]).toContain('VLAN "the blue one"')
  })

  it('finds repeated VLANs, ranges and addresses inside the file', () => {
    expect(warningsFor('vlans', 'name,vlanId\nVoice,71\nPhones,71')[1]).toContain('repeats row 2 of this file')
    expect(warningsFor('subnets', 'name,cidr\nA,10.71.0.0/24\nB,10.71.0.0/24')[1]).toContain('repeats row 2 of this file')
    expect(warningsFor('ip_records', 'ipAddress,status\n10.71.0.5,used\n10.71.0.5,reserved')[1]).toContain('repeats row 2 of this file')
    expect(warningsFor('subnets', 'name,cidr\nA,10.71.0.0/24\nB,10.71.0.0/16')[1]).toContain('contains A (10.71.0.0/24)')
  })

  it.each([
    ['vlans', 'name,vlanId\nVoice,71\nCameras,72'],
    ['subnets', 'name,cidr\nVoice LAN,10.71.0.0/24'],
    ['ip_records', 'ipAddress,status,asset\n10.71.0.5,used,LP-MAG-02\n10.71.0.6,reserved,'],
    ['switch_ports', 'switch,port,asset\nSW-MAG-01,31,LP-MAG-02\nSW-MAG-01,32,'],
    ['access_points', 'name,ip,mac\nAP-NEW,10.71.0.7,00:11:22:33:44:55'],
    ['ssids', 'ssid,vlan\nGuests,40'],
  ] as const)('skips %s that an earlier import already added', (type, csv) => {
    const first = applyNetworkCsvImport(data, 'ws-acme', type, csv)
    const second = applyNetworkCsvImport(first.data, 'ws-acme', type, csv)
    const rows = csv.split('\n').length - 1

    expect(first.report.importedCount).toBe(rows)
    expect(second.report).toMatchObject({ importedCount: 0, skippedCount: rows })
    expect(second.preview.rows[0].warnings.join(' ')).toContain('already in this workspace')
  })

  it('imports a cable by name, from either side', () => {
    const patch = applyNetworkCsvImport(data, 'ws-acme', 'patch_ports', 'patch_panel,port,switch,switch_port\nWarehouse Patch Panel PP-WH-01,PP-30,SW-MAG-01,24')
    const byName = applyNetworkCsvImport(data, 'ws-acme', 'switch_ports', 'switch,port,connectedTo\nSW-MAG-01,30,PP-WH-01 port 18')
    const unknown = buildNetworkCsvImportPreview(data, 'ws-acme', 'patch_ports', 'patch_panel,port,switch,switch_port\nWarehouse Patch Panel PP-WH-01,PP-31,SW-MAG-01,99')

    expect(patch.data.networkObjects.find((item) => item.portLabel === 'PP-30')?.connectedNetworkObjectId).toBe('net-acme-swmag01-p24')
    expect(byName.data.networkObjects.find((item) => item.portLabel === '30')?.connectedNetworkObjectId).toBe('net-acme-pp-wh01-p18')
    expect(unknown.rows[0].warnings.join(' ')).toContain('Port "99" is not documented')
  })

  it('leaves a cable out when the device it names is not documented', () => {
    const csv = 'patch_panel,port,switch,switch_port\nWarehouse Patch Panel PP-WH-01,PP-32,SW-GONE,24'
    const result = applyNetworkCsvImport(data, 'ws-acme', 'patch_ports', csv)

    expect(result.data.networkObjects.find((item) => item.portLabel === 'PP-32')?.connectedNetworkObjectId).toBeFalsy()
    expect(result.preview.rows[0].warnings.join(' ')).toContain('"SW-GONE" has no documented ports')
  })

  it('says nothing about a cable when the export wrote that none is documented', () => {
    expect(warningsFor('switch_ports', 'switch,port,patch_panel,patch_port\nSW-MAG-01,33,Not documented,Not documented')[0]).not.toMatch(/Port|documented ports/)
  })

  it('reads its own switch port matrix back, cable included', () => {
    const linked = { ...data, networkObjects: data.networkObjects.map((item) => item.id === 'net-acme-pp-wh01-p24' ? { ...item, connectedNetworkObjectId: 'net-acme-swmag01-p24' } : item) }
    const csv = exportSwitchPortMatrixCsv(linked, 'ws-acme')
    const emptied = { ...linked, networkObjects: linked.networkObjects.filter((item) => item.workspaceId !== 'ws-acme' || item.networkType !== 'switch_port') }
    const result = applyNetworkCsvImport(emptied, 'ws-acme', 'switch_ports', csv)
    const port = result.data.networkObjects.find((item) => item.networkType === 'switch_port' && item.portLabel === '24' && item.workspaceId === 'ws-acme')

    expect(result.report.errorCount).toBe(0)
    expect(port).toMatchObject({ parentNetworkObjectId: 'net-acme-swmag01', connectedNetworkObjectId: 'net-acme-pp-wh01-p24' })
    expect(exportSwitchPortMatrixCsv(result.data, 'ws-acme')).toBe(csv)
  })

  it('leaves out rows that describe another kind of object', () => {
    const preview = buildNetworkCsvImportPreview(data, 'ws-acme', 'vlans', 'name,networkType,vlanId\nVoice,vlan,71\nSW-NEW,switch,')

    expect(preview.rows.map((row) => row.status)).toEqual(['ready', 'skipped'])
    expect(preview.rows[1].warnings.join(' ')).toContain('describes a switch')
  })

  it('reports an unreadable file instead of throwing', () => {
    expect(buildNetworkCsvImportPreview(data, 'ws-acme', 'vlans', 'name,notes\nVoice,"open').errors[0]).toContain('quote')
  })
})
