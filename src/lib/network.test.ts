import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  buildNetworkMissingInformation,
  buildNetworkOverview,
  buildPatchPanelMapping,
  buildRackLayout,
  buildRackMissingInformation,
  applyNetworkCsvImport,
  buildNetworkCsvImportPreview,
  buildSubnetUsageReport,
  buildSwitchPortMatrix,
  exportSwitchPortMatrixCsv,
  ipAddressRecordsForWorkspace,
  networkTypeLabel,
  sanitizeNetworkRelations,
  validateIpAddressRecordDraft,
  validateCidr,
  validateIpv4,
  validateMacAddress,
  validateNetworkObjectDraft,
  validateRackDraft,
  validateRackUnitDraft,
  validateVlanId,
} from './network'

describe('network documentation helpers', () => {
  const data = createSeedData()

  it('validates network object fields and filters cross-workspace relations', () => {
    const result = validateNetworkObjectDraft(
      {
        id: 'net-new-subnet',
        workspaceId: 'ws-acme',
        name: '',
        networkType: 'subnet',
        cidr: '192.168.500.0/24',
        gateway: '192.168.40.1',
        vlanId: 5000,
        macAddress: 'not-a-mac',
        description: 'warehouse subnet',
        notes: 'api token: a8f3k29dk2',
        linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
        linkedLocationIds: ['loc-acme-wh-zoneb', 'loc-nova-server'],
        linkedVendorIds: ['vendor-acme-zebra', 'vendor-nova-microsoft'],
        linkedContractIds: ['contract-acme-zebra-support', 'contract-nova-m365'],
        linkedKnownIssueIds: ['ki-acme-queue-hang', 'ki-nova-meeting-audio'],
      },
      data,
      'ws-acme',
    )

    expect(result.errors.name).toContain('required')
    expect(result.errors.cidr).toContain('CIDR')
    expect(result.errors.vlanId).toContain('1-4094')
    expect(result.errors.macAddress).toContain('MAC')
    expect(result.errors.notes).toContain('secret')
    expect(result.value.linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(result.value.linkedServiceIds).toEqual(['srv-acme-print'])
    expect(result.value.linkedLocationIds).toEqual(['loc-acme-wh-zoneb'])
    expect(result.value.linkedVendorIds).toEqual(['vendor-acme-zebra'])
    expect(result.value.linkedContractIds).toEqual(['contract-acme-zebra-support'])
    expect(result.value.linkedKnownIssueIds).toEqual(['ki-acme-queue-hang'])
  })

  it('warns on duplicate VLANs, subnets, switch ports and SSIDs in scope', () => {
    const vlan = validateNetworkObjectDraft(
      { id: 'net-dup-vlan', workspaceId: 'ws-acme', name: 'Duplicate VLAN', networkType: 'vlan', vlanId: 40 },
      data,
      'ws-acme',
    )
    const subnet = validateNetworkObjectDraft(
      { id: 'net-dup-subnet', workspaceId: 'ws-acme', name: 'Duplicate subnet', networkType: 'subnet', cidr: '192.168.40.0/24' },
      data,
      'ws-acme',
    )
    const switchPort = validateNetworkObjectDraft(
      { id: 'net-dup-port', workspaceId: 'ws-acme', name: 'Duplicate port', networkType: 'switch_port', parentNetworkObjectId: 'net-acme-swmag01', portLabel: '24' },
      data,
      'ws-acme',
    )
    const ssid = validateNetworkObjectDraft(
      { id: 'net-dup-ssid', workspaceId: 'ws-acme', name: 'ACME-Scanner', networkType: 'ssid', siteId: 'site-acme-wh' },
      data,
      'ws-acme',
    )

    expect(vlan.warnings.vlanId).toContain('already documented')
    expect(subnet.warnings.cidr).toContain('already documented')
    expect(switchPort.warnings.portLabel).toContain('already documented')
    expect(ssid.warnings.name).toContain('already documented')
  })

  it('builds overview counts and missing information from network objects', () => {
    const overview = buildNetworkOverview(data, 'ws-acme')
    const missing = buildNetworkMissingInformation(data, 'ws-acme')

    expect(overview.vlans).toBeGreaterThanOrEqual(1)
    expect(overview.subnets).toBeGreaterThanOrEqual(1)
    expect(overview.switches).toBeGreaterThanOrEqual(1)
    expect(overview.documentedPorts).toBeGreaterThanOrEqual(1)
    expect(overview.wifi).toBeGreaterThanOrEqual(1)
    expect(missing.some((item) => item.objectType === 'Network' && item.field.includes('Gateway'))).toBe(true)
  })

  it('builds rack layout with workspace-scoped unit assignments', () => {
    const layout = buildRackLayout(data, 'ws-acme')

    expect(layout.racks.map((rack) => rack.name)).toContain('Rack WH-01')
    expect(layout.racks.some((rack) => rack.name.includes('Nova'))).toBe(false)
    expect(layout.racks.find((rack) => rack.name === 'Rack WH-01')?.heightU).toBe(42)
    expect(layout.units.find((unit) => unit.rackName === 'Rack WH-01' && unit.unit === 24)?.assetName).toBe('SW-MAG-01')
  })

  it('validates racks and rack units inside the active workspace', () => {
    const rack = validateRackDraft({
      id: 'rack-new',
      workspaceId: 'ws-acme',
      name: '',
      siteId: 'site-nova-main',
      locationId: 'loc-nova-server',
      heightU: 0,
      notes: 'token: a8f3k29dk2',
    }, data, 'ws-acme')

    expect(rack.errors.name).toContain('required')
    expect(rack.errors.heightU).toContain('1 and 60')
    expect(rack.errors.notes).toContain('secret')
    expect(rack.value.siteId).toBe('')
    expect(rack.value.locationId).toBe('')

    const unit = validateRackUnitDraft({
      id: 'ru-new',
      workspaceId: 'ws-acme',
      rackId: 'rack-acme-wh01',
      unit: 24,
      linkedAssetId: 'ast-nova-lap204',
      label: 'Duplicate switch unit',
      notes: 'safe notes',
    }, data, 'ws-acme')

    expect(unit.warnings.unit).toContain('already assigned')
    expect(unit.value.linkedAssetId).toBe('')
  })

  it('warns about rack-mounted assets without a documented rack position', () => {
    const missing = buildRackMissingInformation(createSeedData({
      assets: [{
        id: 'ast-acme-rackless-server',
        workspaceId: 'ws-acme',
        name: 'APP-SRV-01',
        assetType: 'Server',
        brand: 'Dell',
        model: 'R650',
        serialNumber: 'srv-01',
        assetTag: 'SRV-01',
        status: 'in_use',
        siteId: 'site-acme-wh',
        locationId: 'loc-acme-wh-server',
        assignedUserId: '',
        ipAddress: '192.168.40.20',
        macAddress: '',
        notes: 'Rack server awaiting physical documentation.',
        serviceIds: [],
        procedureIds: [],
        knownIssueIds: [],
        tagIds: [],
        qualityScore: 80,
        missingFields: [],
      }],
    }), 'ws-acme')

    expect(missing.some((item) => item.objectName === 'APP-SRV-01' && item.field === 'Rack position')).toBe(true)
  })

  it('validates scalar network helpers', () => {
    expect(validateIpv4('192.168.40.1')).toBe(true)
    expect(validateIpv4('999.168.40.1')).toBe(false)
    expect(validateCidr('192.168.40.0/24')).toBe(true)
    expect(validateCidr('192.168.40.0/99')).toBe(false)
    expect(validateVlanId(4094)).toBe(true)
    expect(validateVlanId(4095)).toBe(false)
    expect(validateMacAddress('00:17:AC:8D:1F:B2')).toBe(true)
    expect(validateMacAddress('bad-mac')).toBe(false)
    expect(networkTypeLabel('dhcp_scope')).toBe('DHCP scope')
  })

  it('sanitizes parent and relation IDs inside the active workspace', () => {
    const sanitized = sanitizeNetworkRelations(
      {
        workspaceId: 'ws-acme',
        networkType: 'switch_port',
        parentNetworkObjectId: 'net-nova-switch',
        linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
      },
      data,
      'ws-acme',
    )

    expect(sanitized.parentNetworkObjectId).toBe('')
    expect(sanitized.linkedAssetIds).toEqual(['ast-acme-lpmag02'])
  })

  it('validates IP address records and filters relations to the active workspace', () => {
    const result = validateIpAddressRecordDraft(
      {
        id: 'ip-new',
        workspaceId: 'ws-acme',
        ipAddress: '192.168.40.88',
        status: 'used',
        subnetId: 'net-acme-subnet-warehouse',
        linkedAssetId: 'ast-acme-lpmag02',
        linkedNetworkObjectId: 'net-nova-switch',
        linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
        notes: 'printer static address',
      },
      data,
      'ws-acme',
    )

    expect(result.errors).toEqual({})
    expect(result.value.workspaceId).toBe('ws-acme')
    expect(result.value.linkedAssetId).toBe('ast-acme-lpmag02')
    expect(result.value.linkedNetworkObjectId).toBe('')
    expect(result.value.linkedServiceIds).toEqual(['srv-acme-print'])
  })

  it('warns on duplicate IP addresses within a workspace only', () => {
    const scoped = createSeedData({
      ipAddressRecords: [
        {
          id: 'ip-acme-printer',
          workspaceId: 'ws-acme',
          ipAddress: '192.168.40.22',
          status: 'used',
          linkedAssetId: 'ast-acme-lpmag02',
          linkedServiceIds: ['srv-acme-print'],
          notes: 'Existing printer IP.',
          createdAt: '2026-06-27T10:00:00.000Z',
          updatedAt: '2026-06-27T10:00:00.000Z',
        },
        {
          id: 'ip-nova-same',
          workspaceId: 'ws-nova',
          ipAddress: '192.168.40.22',
          status: 'used',
          linkedServiceIds: [],
          notes: 'Allowed because workspace scoped.',
          createdAt: '2026-06-27T10:00:00.000Z',
          updatedAt: '2026-06-27T10:00:00.000Z',
        },
      ],
    })
    const duplicate = validateIpAddressRecordDraft({ ipAddress: '192.168.40.22', status: 'reserved' }, scoped, 'ws-acme')
    const nova = validateIpAddressRecordDraft({ ipAddress: '192.168.40.22', status: 'reserved' }, scoped, 'ws-nova')

    expect(duplicate.warnings.ipAddress).toContain('already documented')
    expect(nova.warnings.ipAddress).toContain('already documented')
    expect(ipAddressRecordsForWorkspace(scoped, 'ws-acme')).toHaveLength(1)
    expect(ipAddressRecordsForWorkspace(scoped, 'ws-nova')).toHaveLength(1)
  })

  it('calculates subnet capacity and IP status usage from documented records', () => {
    const scoped = createSeedData({
      ipAddressRecords: [
        { id: 'ip-used', workspaceId: 'ws-acme', ipAddress: '192.168.40.22', status: 'used', subnetId: 'net-acme-subnet40', linkedServiceIds: [], notes: '' },
        { id: 'ip-reserved', workspaceId: 'ws-acme', ipAddress: '192.168.40.88', status: 'reserved', subnetId: 'net-acme-subnet40', linkedServiceIds: [], notes: '' },
        { id: 'ip-available', workspaceId: 'ws-acme', ipAddress: '192.168.40.89', status: 'available', subnetId: 'net-acme-subnet40', linkedServiceIds: [], notes: '' },
        { id: 'ip-unknown', workspaceId: 'ws-acme', ipAddress: '192.168.40.90', status: 'unknown', subnetId: 'net-acme-subnet40', linkedServiceIds: [], notes: '' },
        { id: 'ip-outside', workspaceId: 'ws-acme', ipAddress: '192.168.41.10', status: 'used', subnetId: 'net-acme-subnet40', linkedServiceIds: [], notes: '' },
        { id: 'ip-nova', workspaceId: 'ws-nova', ipAddress: '192.168.40.22', status: 'used', linkedServiceIds: [], notes: '' },
      ],
    })

    const report = buildSubnetUsageReport(scoped, 'ws-acme')
    const subnet = report.subnets.find((item) => item.subnetId === 'net-acme-subnet40')

    expect(subnet?.capacity).toBe(254)
    expect(subnet?.used).toBe(1)
    expect(subnet?.reserved).toBe(1)
    expect(subnet?.available).toBe(1)
    expect(subnet?.unknown).toBe(1)
    expect(subnet?.outsideIpIds).toEqual(['ip-outside'])
    expect(report.orphanedIpRecords.map((item) => item.id)).not.toContain('ip-nova')
  })

  it('detects duplicate VLAN IDs and VLANs without a documented subnet', () => {
    const scoped = createSeedData({
      networkObjects: [
        ...data.networkObjects,
        {
          id: 'net-acme-vlan40-duplicate',
          workspaceId: 'ws-acme',
          name: 'Duplicate Warehouse VLAN',
          networkType: 'vlan',
          status: 'active',
          vlanId: 40,
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: '',
        },
        {
          id: 'net-acme-vlan99',
          workspaceId: 'ws-acme',
          name: 'Temporary staging VLAN',
          networkType: 'vlan',
          status: 'planned',
          vlanId: 99,
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: '',
        },
      ],
    })

    const report = buildSubnetUsageReport(scoped, 'ws-acme')
    const missing = buildNetworkMissingInformation(scoped, 'ws-acme')

    expect(report.duplicateVlans.map((item) => item.vlanId)).toContain(40)
    expect(report.vlansWithoutSubnet.map((item) => item.id)).toContain('net-acme-vlan99')
    expect(missing.some((item) => item.objectId === 'net-acme-vlan40-duplicate' && item.field === 'Duplicate VLAN ID')).toBe(true)
    expect(missing.some((item) => item.objectId === 'net-acme-vlan99' && item.field === 'Linked subnet')).toBe(true)
  })

  it('builds a naturally sorted switch port matrix with relation context and missing labels', () => {
    const scoped = createSeedData({
      networkObjects: [
        ...data.networkObjects,
        {
          id: 'net-acme-swmag01-p10',
          workspaceId: 'ws-acme',
          name: 'SW-MAG-01 Gi1/0/10',
          networkType: 'switch_port',
          status: 'active',
          portLabel: 'Gi1/0/10',
          parentNetworkObjectId: 'net-acme-swmag01',
          vlanId: 40,
          linkedAssetIds: ['ast-acme-lpmag01'],
          linkedServiceIds: [],
          linkedLocationIds: ['loc-acme-wh-zoneb'],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: 'Printer patch.',
          notes: 'Known good patch.',
        },
        {
          id: 'net-acme-swmag01-p2',
          workspaceId: 'ws-acme',
          name: 'SW-MAG-01 Gi1/0/2',
          networkType: 'switch_port',
          status: 'active',
          portLabel: 'Gi1/0/2',
          parentNetworkObjectId: 'net-acme-swmag01',
          vlanId: 40,
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: ['loc-acme-wh-zonec'],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: '',
        },
        {
          id: 'net-acme-swmag01-p1',
          workspaceId: 'ws-acme',
          name: 'SW-MAG-01 Gi1/0/1',
          networkType: 'switch_port',
          status: 'unknown',
          portLabel: 'Gi1/0/1',
          parentNetworkObjectId: 'net-acme-swmag01',
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: '',
        },
        {
          id: 'net-nova-port',
          workspaceId: 'ws-nova',
          name: 'Nova port',
          networkType: 'switch_port',
          status: 'active',
          portLabel: 'Gi1/0/1',
          parentNetworkObjectId: 'net-nova-switch',
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: '',
        },
      ],
    })

    const matrix = buildSwitchPortMatrix(scoped, 'ws-acme')
    const rowsForSwitch = matrix.rows.filter((row) => row.switchName === 'SW-MAG-01')

    expect(rowsForSwitch.map((row) => row.portLabel).slice(0, 4)).toEqual(['Gi1/0/1', 'Gi1/0/2', 'Gi1/0/10', '24'])
    expect(rowsForSwitch.find((row) => row.portLabel === 'Gi1/0/10')?.assetNames).toEqual(['LP-MAG-01'])
    expect(rowsForSwitch.find((row) => row.portLabel === 'Gi1/0/2')?.locationNames).toEqual(['Warehouse Zone C'])
    expect(rowsForSwitch.find((row) => row.portLabel === 'Gi1/0/1')?.missingInfo).toContain('Linked asset or location')
    expect(matrix.missingLabels.map((row) => row.portId)).toContain('net-acme-swmag01-p1')
    expect(matrix.rows.some((row) => row.workspaceId === 'ws-nova')).toBe(false)
  })

  it('builds a workspace-scoped patch panel mapping from patch ports to switch ports and physical endpoints', () => {
    const scoped = createSeedData({
      networkObjects: [
        ...data.networkObjects.filter((item) => !item.id.startsWith('net-acme-pp-wh01')),
        {
          id: 'net-acme-pp-wh01',
          workspaceId: 'ws-acme',
          name: 'Warehouse Patch Panel PP-WH-01',
          networkType: 'patch_panel',
          status: 'active',
          locationId: 'loc-acme-wh-server',
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: 'Main warehouse patch panel.',
          notes: 'Labels are mirrored from switch port references.',
        },
        {
          id: 'net-acme-pp-wh01-p24',
          workspaceId: 'ws-acme',
          name: 'PP-WH-01 port 24',
          networkType: 'patch_port',
          status: 'active',
          portLabel: 'PP-24',
          parentNetworkObjectId: 'net-acme-pp-wh01',
          connectedNetworkObjectId: 'net-acme-swmag01-p24',
          linkedAssetIds: ['ast-acme-ap02'],
          linkedServiceIds: [],
          linkedLocationIds: ['loc-acme-wh-zonec'],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: 'Warehouse scanner AP patch.',
          notes: '',
        },
        {
          id: 'net-acme-pp-wh01-unlabelled',
          workspaceId: 'ws-acme',
          name: 'PP-WH-01 unlabelled port',
          networkType: 'patch_port',
          status: 'unknown',
          parentNetworkObjectId: 'net-acme-pp-wh01',
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: '',
        },
        {
          id: 'net-nova-pp01',
          workspaceId: 'ws-nova',
          name: 'Nova Patch Panel',
          networkType: 'patch_panel',
          status: 'active',
          linkedAssetIds: [],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: '',
        },
      ],
    })

    const mapping = buildPatchPanelMapping(scoped, 'ws-acme')
    const panel = mapping.panels.find((item) => item.patchPanelId === 'net-acme-pp-wh01')
    const mappedPort = panel?.ports.find((port) => port.patchPortId === 'net-acme-pp-wh01-p24')
    const unlabelled = panel?.ports.find((port) => port.patchPortId === 'net-acme-pp-wh01-unlabelled')

    expect(mapping.panels.map((item) => item.patchPanelName)).toContain('Warehouse Patch Panel PP-WH-01')
    expect(mapping.panels.some((item) => item.patchPanelName.includes('Nova'))).toBe(false)
    expect(mappedPort?.patchPortLabel).toBe('PP-24')
    expect(mappedPort?.switchName).toBe('SW-MAG-01')
    expect(mappedPort?.switchPortLabel).toBe('24')
    expect(mappedPort?.locationNames).toEqual(['Warehouse Zone C'])
    expect(mappedPort?.assetNames).toEqual(['AP-MAG-02'])
    expect(mappedPort?.missingInfo).toEqual([])
    expect(unlabelled?.missingInfo).toEqual(['Patch port label', 'Linked switch port', 'Linked asset or location'])
    expect(mapping.missingLabels.map((row) => row.patchPortId)).toContain('net-acme-pp-wh01-unlabelled')
  })

  it('exports the switch port matrix as CSV with escaped values', () => {
    const scoped = createSeedData({
      networkObjects: [
        ...data.networkObjects,
        {
          id: 'net-acme-swmag01-p1',
          workspaceId: 'ws-acme',
          name: 'SW-MAG-01 port with comma',
          networkType: 'switch_port',
          status: 'active',
          portLabel: 'Gi1/0/1',
          parentNetworkObjectId: 'net-acme-swmag01',
          connectedNetworkObjectId: 'net-acme-pp-wh01-p18',
          vlanId: 40,
          linkedAssetIds: ['ast-acme-lpmag02'],
          linkedServiceIds: [],
          linkedLocationIds: [],
          linkedVendorIds: [],
          linkedContractIds: [],
          linkedKnownIssueIds: [],
          description: '',
          notes: 'Patch, check label',
        },
      ],
    })

    const csv = exportSwitchPortMatrixCsv(scoped, 'ws-acme')

    expect(csv).toContain('Switch,Port,Status,VLAN,Patch panel,Patch port,Location,Asset,Review,Missing info,Notes')
    expect(csv).toContain('SW-MAG-01,Gi1/0/1,active,40,Warehouse Patch Panel PP-WH-01,PP-18,None linked,LP-MAG-02,unknown,None,"Patch, check label"')
    expect(csv).not.toContain('Nova')
  })

  it('previews network CSV imports with validation and duplicate warnings', () => {
    const csv = [
      'name,vlanId,description',
      'Warehouse Voice,40,Duplicate VLAN warning',
      'Warehouse Cameras,60,Camera VLAN',
      ',70,Missing name',
      'Secret VLAN,61,api key: a8f3k29dk2',
    ].join('\n')

    const preview = buildNetworkCsvImportPreview(data, 'ws-acme', 'vlans', csv)

    expect(preview.totalRows).toBe(4)
    expect(preview.importableRows).toBe(2)
    expect(preview.skippedRows).toBe(2)
    expect(preview.warnings).toContain('Row 2: This VLAN ID is already documented in this workspace.')
    expect(preview.rows[0]).toMatchObject({
      rowNumber: 2,
      status: 'warning',
      objectType: 'VLAN',
      name: 'Warehouse Voice',
    })
    expect(preview.rows[1]).toMatchObject({
      rowNumber: 3,
      status: 'ready',
      objectType: 'VLAN',
      name: 'Warehouse Cameras',
    })
    expect(preview.rows[2].errors).toContain('Network object name is required.')
    expect(preview.rows[3].errors.some((error) => error.includes('secret'))).toBe(true)
  })

  it('applies network CSV imports without leaking cross-workspace data', () => {
    const scoped = createSeedData({
      ipAddressRecords: [
        ...data.ipAddressRecords,
        {
          id: 'ip-existing-40-22',
          workspaceId: 'ws-acme',
          ipAddress: '192.168.40.22',
          status: 'used',
          subnetId: 'net-acme-subnet-mag',
          linkedServiceIds: [],
          notes: 'Existing documented printer IP',
        },
      ],
    })
    const csv = [
      'ipAddress,status,subnet,asset,notes',
      '192.168.40.88,reserved,192.168.40.0/24,LP-MAG-02,Reserved for labelprinter',
      '192.168.40.22,used,192.168.40.0/24,LP-MAG-02,Duplicate IP warning',
    ].join('\n')

    const result = applyNetworkCsvImport(scoped, 'ws-acme', 'ip_records', csv)

    expect(result.report.importedCount).toBe(2)
    expect(result.report.warningCount).toBe(1)
    expect(result.data.ipAddressRecords.some((record) => record.workspaceId === 'ws-acme' && record.ipAddress === '192.168.40.88')).toBe(true)
    const imported = result.data.ipAddressRecords.find((record) => record.ipAddress === '192.168.40.88')
    expect(imported?.subnetId).toBe('net-acme-subnet40')
    expect(imported?.linkedAssetId).toBe('ast-acme-lpmag02')
    expect(result.data.ipAddressRecords.some((record) => record.workspaceId === 'ws-nova' && record.ipAddress === '192.168.40.88')).toBe(false)
  })
})
