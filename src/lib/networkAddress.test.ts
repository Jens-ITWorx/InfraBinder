import { describe, expect, it } from 'vitest'
import type { IpAddressRecord, NetworkObject } from '../types'
import { cidrContains, cidrRelation, parseCidr, subnetCapacity } from './networkAddress'
import { buildSubnetUsageReport, validateCidr, validateIp, validateIpAddressRecordDraft, validateNetworkObjectDraft } from './network'
import { createSeedData } from './repositorySeed'

function networkObject(patch: Partial<NetworkObject>): NetworkObject {
  return {
    id: 'net-x', workspaceId: 'ws-acme', name: 'X', networkType: 'subnet', status: 'active', description: '', notes: '',
    linkedAssetIds: [], linkedServiceIds: [], linkedLocationIds: [], linkedVendorIds: [], linkedContractIds: [], linkedKnownIssueIds: [],
    ...patch,
  }
}
function record(id: string, ipAddress: string, patch: Partial<IpAddressRecord> = {}): IpAddressRecord {
  return { id, workspaceId: 'ws-acme', ipAddress, status: 'used', subnetId: 'net-lan', linkedServiceIds: [], notes: '', ...patch }
}

describe('network addresses', () => {
  it.each(['10.0.0.0/', '10.0.0.0', '/24', '10.0.0.0/24/99', '10.0.0.0/33', '10.0.0.0/ 24', '10.0.0.0/+8', '10.0.0.0/1e1', '10.0.0/24', '2001:db8::/129', '2001:db8:::/32'])('rejects %s as a range', (value) => {
    expect(validateCidr(value)).toBe(false)
  })

  it.each(['10.0.0.0/8', '0.0.0.0/0', '192.168.40.7/32', '2001:db8::/32', 'fd00:10:20::/64', '::/0'])('accepts %s as a range', (value) => {
    expect(validateCidr(value)).toBe(true)
  })

  it.each([
    ['192.168.1.1', true], ['256.1.1.1', false], ['1.2.3', false], ['01.2.3.4', false],
    ['::1', true], ['fe80::1', true], ['2001:db8:0:0:0:0:0:1', true], ['::ffff:192.0.2.1', true], ['2001:DB8::A', true],
    ['2001:db8::1::2', false], ['1:2:3:4:5:6:7', false], ['1:2:3:4:5:6:7:8:9', false], ['12345::', false], [':1', false], ['1:2:3:4:5:6:7::8', false], ['', false],
  ])('knows whether %s is an address', (value, expected) => {
    expect(validateIp(value)).toBe(expected)
  })

  it('tells containment apart from other ranges, whatever the notation', () => {
    expect(cidrContains('192.168.40.0/24', '192.168.40.200')).toBe(true)
    expect(cidrContains('192.168.40.0/24', '192.168.41.1')).toBe(false)
    expect(cidrContains('2001:db8::/32', '2001:0db8:1::5')).toBe(true)
    expect(cidrContains('0.0.0.0/0', '::1')).toBe(false)
    expect(cidrRelation('10.0.0.0/16', '10.0.4.0/24')).toBe('contains')
    expect(cidrRelation('10.0.4.0/24', '10.0.0.0/16')).toBe('inside')
    expect(cidrRelation('2001:db8::/64', '2001:0DB8:0::/64')).toBe('same')
    expect(cidrRelation('10.0.4.0/24', '10.0.5.0/24')).toBeUndefined()
    expect(parseCidr('10.0.0.9/24')?.start).toBe(parseCidr('10.0.0.0/24')?.start)
  })

  it('counts usable IPv4 addresses and gives IPv6 no percentage base', () => {
    expect(subnetCapacity('10.0.0.0/24')).toBe(254)
    expect(subnetCapacity('10.0.0.0/31')).toBe(2)
    expect(subnetCapacity('10.0.0.1/32')).toBe(1)
    expect(subnetCapacity('2001:db8::/64')).toBe(0)
    expect(subnetCapacity('nonsense')).toBe(0)
  })
})

describe('address checks on records', () => {
  const lan = networkObject({ id: 'net-lan', name: 'Office LAN', cidr: '10.1.0.0/24', gateway: '10.1.0.1' })
  const data = createSeedData({ networkObjects: [lan] })

  it('warns when a subnet repeats, contains or sits inside another one', () => {
    const cidrWarning = (cidr: string) => validateNetworkObjectDraft({ id: 'new', name: 'New', networkType: 'subnet', cidr }, data, 'ws-acme').warnings.cidr

    expect(cidrWarning('10.1.0.0/24')).toBe('This subnet CIDR is already documented in this workspace.')
    expect(cidrWarning('10.1.0.128/25')).toBe('This range lies inside Office LAN (10.1.0.0/24).')
    expect(cidrWarning('10.1.0.0/16')).toBe('This range contains Office LAN (10.1.0.0/24).')
    expect(cidrWarning('10.2.0.0/24')).toBeUndefined()
  })

  it('warns when a gateway or address is outside its subnet and accepts IPv6', () => {
    const outside = validateNetworkObjectDraft({ id: 'new', name: 'New', networkType: 'subnet', cidr: '10.2.0.0/24', gateway: '10.3.0.1' }, data, 'ws-acme')
    const sixth = validateNetworkObjectDraft({ id: 'new', name: 'New', networkType: 'subnet', cidr: '2001:db8:5::/64', gateway: '2001:db8:5::1' }, data, 'ws-acme')
    const address = (ipAddress: string) => validateIpAddressRecordDraft({ ipAddress, subnetId: 'net-lan' }, data, 'ws-acme')

    expect(outside.errors).toEqual({})
    expect(outside.warnings.gateway).toBe('This gateway is outside 10.2.0.0/24.')
    expect(sixth.errors).toEqual({})
    expect(sixth.warnings).toEqual({})
    expect(address('10.1.0.9').warnings).toEqual({})
    expect(address('10.9.0.9').warnings.ipAddress).toBe('This address is outside Office LAN (10.1.0.0/24).')
    expect(address('2001:db8::9').errors).toEqual({})
    expect(address('10.1.0.999').errors.ipAddress).toBe('Enter a valid IP address.')
  })

  it('recognises an IPv6 address that is already documented in another notation', () => {
    const known = createSeedData({ networkObjects: [lan], ipAddressRecords: [record('ip-1', '2001:db8::1', { subnetId: '' })] })

    expect(validateIpAddressRecordDraft({ ipAddress: '2001:0DB8:0::0001' }, known, 'ws-acme').warnings.ipAddress).toContain('already documented')
  })

  it('counts an address once, however many records mention it', () => {
    const usage = buildSubnetUsageReport({
      networkObjects: [lan],
      ipAddressRecords: [
        record('ip-1', '10.1.0.5'),
        record('ip-2', '10.1.0.5'),
        record('ip-3', '10.1.0.6', { status: 'reserved' }),
        record('ip-4', '10.1.0.6'),
      ],
    }, 'ws-acme').subnets[0]

    expect(usage).toMatchObject({ used: 2, reserved: 0, documented: 2, capacity: 254 })
  })
})
