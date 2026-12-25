import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  filterWorkspaceRelationIds,
  mayStore,
  validateAssetDraft,
  validateKnownIssueDraft,
  validateContractDraft,
  validateLicenseDraft,
  validateLocationDraft,
  validateVendorDraft,
  validateProcedureDraft,
  validateSiteDraft,
  validateServiceDraft,
  validateUserDraft,
  validateWorkspaceDraft,
} from './forms'

describe('production form helpers', () => {
  const data = createSeedData()

  it('validates required workspace names and secret guardrails', () => {
    const result = validateWorkspaceDraft({ name: '', description: 'api token: 8f3kd92mfk20' })

    expect(result.errors.name).toContain('required')
    expect(result.errors.description).toContain('secret')
  })

  it('validates asset IPs, filters cross-workspace relations and warns on duplicates', () => {
    const result = validateAssetDraft(
      {
        id: 'new-asset',
        workspaceId: 'ws-acme',
        name: 'New label printer',
        assetTag: 'AST-ACME-1082',
        serialNumber: 'ZBR9821415',
        ipAddress: '999.10.10.10',
        notes: 'No secrets here',
        serviceIds: ['srv-acme-print', 'srv-nova-vpn'],
        procedureIds: ['proc-acme-prn-reset', 'proc-nova-mfa-reset'],
        knownIssueIds: ['ki-acme-queue-hang', 'ki-nova-meeting-audio'],
      },
      data,
      'ws-acme',
    )

    expect(result.errors.ipAddress).toContain('valid IP address')
    expect(result.warnings.assetTag).toContain('already exists')
    expect(result.warnings.serialNumber).toContain('already exists')
    expect(result.value.serviceIds).toEqual(['srv-acme-print'])
    expect(result.value.procedureIds).toEqual(['proc-acme-prn-reset'])
    expect(result.value.knownIssueIds).toEqual(['ki-acme-queue-hang'])
  })

  it('validates user email and duplicate user identities', () => {
    const result = validateUserDraft(
      {
        id: 'new-user',
        workspaceId: 'ws-nova',
        displayName: 'Sarah Clone',
        username: 'sarah.m@nova-accountancy.be',
        email: 'not-an-email',
        assetIds: ['ast-nova-lap204', 'ast-acme-lpmag02'],
        serviceIds: ['srv-nova-vpn', 'srv-acme-print'],
      },
      data,
      'ws-nova',
    )

    expect(result.errors.email).toContain('valid email')
    expect(result.warnings.username).toContain('already exists')
    expect(result.value.assetIds).toEqual(['ast-nova-lap204'])
    expect(result.value.serviceIds).toEqual(['srv-nova-vpn'])
  })

  it('validates service and procedure duplicates plus forbidden free text', () => {
    const service = validateServiceDraft(
      { id: 'new-service', workspaceId: 'ws-acme', name: 'Printing', notes: 'secret = Welkom123!' },
      data,
      'ws-acme',
    )
    const procedure = validateProcedureDraft(
      { id: 'new-procedure', workspaceId: 'ws-acme', title: 'Label Printer Reset', steps: ['Log in with pw: Welkom123!'] },
      data,
      'ws-acme',
    )

    expect(service.warnings.name).toContain('already exists')
    expect(service.errors.notes).toContain('secret')
    expect(procedure.warnings.title).toContain('already exists')
    expect(procedure.errors.steps).toContain('secret')
  })

  it('validates structured procedure steps and syncs plain step text', () => {
    const procedure = validateProcedureDraft(
      {
        id: 'new-structured-procedure',
        workspaceId: 'ws-acme',
        title: 'Structured procedure',
        structuredSteps: [
          { id: 'step-1', type: 'check', text: 'Confirm service owner is available' },
          { id: 'step-2', type: 'command', text: 'Restart-Service Spooler', notes: 'api key: sk_' + 'live_8f3kd92mfk20' },
        ],
      },
      data,
      'ws-acme',
    )

    expect(procedure.errors.structuredSteps).toContain('secret')
    expect(procedure.value.steps).toEqual(['Confirm service owner is available', 'Restart-Service Spooler'])
    expect(procedure.value.structuredSteps?.map((step) => step.type)).toEqual(['check', 'command'])
  })

  it('validates known issue linked objects inside the active workspace', () => {
    const result = validateKnownIssueDraft(
      {
        id: 'new-issue',
        workspaceId: 'ws-acme',
        title: '',
        linkedObjectIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        procedureIds: ['proc-acme-prn-reset', 'proc-nova-mfa-reset'],
      },
      data,
      'ws-acme',
    )

    expect(result.errors.title).toContain('required')
    expect(result.value.linkedObjectIds).toEqual(['ast-acme-lpmag02'])
    expect(result.value.procedureIds).toEqual(['proc-acme-prn-reset'])
  })

  it('filters arbitrary relation ids by active workspace', () => {
    expect(filterWorkspaceRelationIds(['srv-acme-print', 'srv-nova-vpn'], data.services, 'ws-acme')).toEqual(['srv-acme-print'])
  })

  it('validates sites with duplicate warnings, secret guardrails and scoped relations', () => {
    const result = validateSiteDraft(
      {
        id: 'site-new',
        workspaceId: 'ws-acme',
        name: 'Warehouse Olen',
        type: 'Warehouse',
        address: 'Industrieweg 1',
        primaryContact: 'operations@acme.test',
        notes: `private key: ${'b3BlbnNzaC1r' + 'ZXktdjEAAAAA2'}`,
        assetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        serviceIds: ['srv-acme-print', 'srv-nova-vpn'],
      },
      data,
      'ws-acme',
    )

    expect(result.warnings.name).toContain('already exists')
    expect(result.errors.notes).toContain('secret')
    expect(result.value.assetIds).toEqual(['ast-acme-lpmag02'])
    expect(result.value.serviceIds).toEqual(['srv-acme-print'])
  })

  it('validates locations with active-workspace site checks, duplicate warnings and scoped relations', () => {
    const invalidSite = validateLocationDraft(
      { id: 'loc-invalid', workspaceId: 'ws-acme', siteId: 'site-nova-hq', name: 'New room' },
      data,
      'ws-acme',
    )
    const result = validateLocationDraft(
      {
        id: 'loc-new',
        workspaceId: 'ws-acme',
        siteId: 'site-acme-wh',
        name: 'Warehouse Zone B',
        type: 'Logistics Floor',
        floor: '0',
        room: 'B',
        notes: 'normal notes',
        assetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        serviceIds: ['srv-acme-print', 'srv-nova-vpn'],
        knownIssueIds: ['ki-acme-queue-hang', 'ki-nova-meeting-audio'],
        procedureIds: ['proc-acme-prn-reset', 'proc-nova-mfa-reset'],
      },
      data,
      'ws-acme',
    )

    expect(invalidSite.errors.siteId).toContain('active workspace')
    expect(result.warnings.name).toContain('already exists')
    expect(result.value.assetIds).toEqual(['ast-acme-lpmag02'])
    expect(result.value.serviceIds).toEqual(['srv-acme-print'])
    expect(result.value.knownIssueIds).toEqual(['ki-acme-queue-hang'])
    expect(result.value.procedureIds).toEqual(['proc-acme-prn-reset'])
  })

  it('validates vendors with scoped relations, URL/email checks and secret guardrails', () => {
    const result = validateVendorDraft(
      {
        id: 'vendor-new',
        workspaceId: 'ws-acme',
        name: 'Zebra Technologies',
        vendorType: 'hardware',
        website: 'not-a-url',
        supportUrl: 'https://support.zebra.example',
        supportEmail: 'support-at-zebra',
        notes: 'api key: sk_' + 'live_8f3kd92mfk20',
        linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
        linkedContractIds: ['contract-acme-zebra-support', 'contract-nova-m365'],
      },
      data,
      'ws-acme',
    )

    expect(result.warnings.name).toContain('already exists')
    expect(result.errors.website).toContain('valid URL')
    expect(result.errors.supportEmail).toContain('valid email')
    expect(result.errors.notes).toContain('secret')
    expect(result.value.linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(result.value.linkedServiceIds).toEqual(['srv-acme-print'])
    expect(result.value.linkedContractIds).toEqual(['contract-acme-zebra-support'])
  })

  it('validates licenses with scoped vendor, users, assets and services', () => {
    const result = validateLicenseDraft(
      {
        id: 'license-new',
        workspaceId: 'ws-acme',
        name: 'Microsoft 365 Business Premium',
        vendorId: 'vendor-nova-microsoft',
        licenseType: 'subscription',
        productName: 'Microsoft 365 Business Premium',
        seatCount: 12,
        assignedUserIds: ['usr-acme-john', 'usr-nova-sarah'],
        linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
        portalUrl: 'ftp://legacy.portal',
        licenseLocation: `license key: ${'X7K2P-9QMRT' + '-4HJ8W-LL3ZV'}`,
      },
      data,
      'ws-acme',
    )

    expect(result.warnings.name).toContain('already exists')
    expect(result.errors.portalUrl).toContain('valid URL')
    expect(result.errors.licenseLocation).toContain('secret')
    expect(result.value.vendorId).toBe('')
    expect(result.value.assignedUserIds).toEqual(['usr-acme-john'])
    expect(result.value.linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(result.value.linkedServiceIds).toEqual(['srv-acme-print'])
  })

  it('validates contracts with scoped vendor, attachments and relations', () => {
    const withAttachment = createSeedData({
      attachments: [
        {
          id: 'att-acme-contract',
          workspaceId: 'ws-acme',
          linkedObjectType: 'contract',
          linkedObjectId: 'contract-acme-zebra-support',
          fileName: 'zebra-support.pdf',
          fileType: 'application/pdf',
          fileSize: 1000,
          description: 'Contract scan.',
          category: 'contract',
          storageRef: 'attachment:att-acme-contract',
          createdAt: '2026-06-26T10:00:00.000Z',
          updatedAt: '2026-06-26T10:00:00.000Z',
        },
      ],
    })
    const result = validateContractDraft(
      {
        id: 'contract-new',
        workspaceId: 'ws-acme',
        name: 'Zebra warehouse support',
        vendorId: 'vendor-acme-zebra',
        contractType: 'support',
        startDate: '2026-99-99',
        endDate: '2027-06-01',
        renewalDate: 'bad-date',
        documentAttachmentIds: ['att-acme-contract', 'att-nova-contract'],
        linkedAssetIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
        linkedServiceIds: ['srv-acme-print', 'srv-nova-vpn'],
        contactNotes: 'portal password: Welkom123!',
      },
      withAttachment,
      'ws-acme',
    )

    expect(result.warnings.name).toContain('already exists')
    expect(result.errors.startDate).toContain('valid date')
    expect(result.errors.renewalDate).toContain('valid date')
    expect(result.errors.contactNotes).toContain('secret')
    expect(result.value.vendorId).toBe('vendor-acme-zebra')
    expect(result.value.documentAttachmentIds).toEqual(['att-acme-contract'])
    expect(result.value.linkedAssetIds).toEqual(['ast-acme-lpmag02'])
    expect(result.value.linkedServiceIds).toEqual(['srv-acme-print'])
  })

  it('normalizes commercial cost metadata without adding accounting behavior', () => {
    const data = createSeedData()
    const vendor = validateVendorDraft(
      {
        id: 'vendor-cost',
        workspaceId: 'ws-acme',
        name: 'Cost vendor',
        vendorType: 'support_partner',
        costEstimate: 1250.75,
        currency: 'eur',
        billingCycle: 'annual',
        costCenter: 'Warehouse Ops',
        budgetOwner: 'Operations Lead',
        notes: 'Cost owner only; no token values.',
      },
      data,
      'ws-acme',
    )
    const license = validateLicenseDraft(
      {
        id: 'license-cost',
        workspaceId: 'ws-acme',
        name: 'Cost license',
        licenseType: 'subscription',
        costEstimate: 49.95,
        currency: 'usd',
        billingCycle: 'monthly',
        costCenter: 'IT Ops',
        budgetOwner: 'Service Owner',
        costNotes: 'Budgeted subscription metadata only.',
      },
      data,
      'ws-acme',
    )
    const contract = validateContractDraft(
      {
        id: 'contract-cost',
        workspaceId: 'ws-acme',
        name: 'Cost contract',
        contractType: 'support',
        costEstimate: Number.NaN,
        currency: 'gbp',
        billingCycle: 'quarterly',
        costCenter: 'Support',
        budgetOwner: 'Contract Owner',
        notes: 'Commercial reference only.',
      },
      data,
      'ws-acme',
    )

    expect(vendor.value.costEstimate).toBe(1250.75)
    expect(vendor.value.currency).toBe('EUR')
    expect(license.value.costEstimate).toBe(49.95)
    expect(license.value.currency).toBe('USD')
    expect(contract.errors.costEstimate).toContain('valid cost')
    expect(contract.value.currency).toBe('GBP')
  })

  it('normalizes support contacts and escalation metadata with guardrails', () => {
    const vendor = validateVendorDraft(
      {
        id: 'vendor-support-contact',
        workspaceId: 'ws-acme',
        name: 'Support Contact Vendor',
        vendorType: 'support_partner',
        supportContactName: '  Zebra Priority Desk  ',
        supportContactRole: 'Hardware escalation',
        supportHours: 'Business hours',
        escalationPath: 'Call priority desk before opening portal case.',
      } as any,
      data,
      'ws-acme',
    )
    const contract = validateContractDraft(
      {
        id: 'contract-escalation-contact',
        workspaceId: 'ws-acme',
        name: 'Escalation Contract',
        contractType: 'support',
        escalationContactName: 'Warehouse contract desk',
        escalationContactEmail: 'not-an-email',
        escalationContactPhone: '+32 14 00 00 20',
        escalationInstructions: 'Log in with password Welkom123!',
      } as any,
      data,
      'ws-acme',
    )
    const service = validateServiceDraft(
      {
        id: 'service-escalation-contact',
        workspaceId: 'ws-acme',
        name: 'Escalation Service',
        escalationOwner: 'Operations lead',
        escalationEmail: 'ops@example.test',
        escalationPhone: '+32 14 00 00 30',
        escalationHours: '24/7 for outages',
      } as any,
      data,
      'ws-acme',
    )

    expect(vendor.value.supportContactName).toBe('Zebra Priority Desk')
    expect(vendor.value.supportHours).toBe('Business hours')
    expect(contract.errors.escalationContactEmail).toContain('valid email')
    expect(contract.errors.escalationInstructions).toContain('secret')
    expect(service.value.escalationOwner).toBe('Operations lead')
    expect(service.value.escalationEmail).toBe('ops@example.test')
  })

  it('accepts text that only talks about passwords', () => {
    const asset = validateAssetDraft({ name: 'Password manager server', notes: 'Reset a user password through the self-service portal.' }, data, 'ws-acme')
    const vendor = validateVendorDraft({ name: 'ISP', credentialLocation: 'Password manager > ISP' }, data, 'ws-acme')

    expect(asset.errors).toEqual({})
    expect(vendor.errors).toEqual({})
  })

  it('accepts an IPv6 address for an asset', () => {
    expect(validateAssetDraft({ name: 'Router', ipAddress: '2001:db8::1' }, data, 'ws-acme').errors).toEqual({})
  })

  it('rejects a contract that ends before it starts and seats below zero', () => {
    const contract = validateContractDraft({ name: 'Line', startDate: '2027-01-01', endDate: '2026-01-01' }, data, 'ws-acme')
    const license = validateLicenseDraft({ name: 'Suite', seatCount: -5 }, data, 'ws-acme')

    expect(contract.errors.endDate).toContain('before the start date')
    expect(license.errors.seatCount).toContain('zero or more')
  })

  it('asks once more when a warning is new, and goes ahead when it was already shown', () => {
    const first = validateAssetDraft({ id: 'new', name: 'Printer', assetTag: 'AST-ACME-1082' }, data, 'ws-acme')

    expect(mayStore(first, undefined)).toBe(false)
    expect(mayStore(first, first)).toBe(true)
    expect(mayStore({ ...first, errors: { name: 'x' } }, first)).toBe(false)
    expect(mayStore({ ...first, warnings: {} }, undefined)).toBe(true)
  })
})
