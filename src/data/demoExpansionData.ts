import type {
  Asset,
  Contract,
  CaptureNote,
  Document,
  KnownIssue,
  License,
  NetworkObject,
  Procedure,
  SavedView,
  Service,
  User,
  Vendor,
} from '../types'

/**
 * Supplemental demo data that fleshes out the thinner mock workspaces
 * (CarePlus, Internal IT, Nova, MSP Operations) so demos feel realistic. Merged into
 * the demo seed only. The real Homelab workspace is unaffected.
 */

const now = '2026-07-01T09:00:00Z'
const review = {
  reviewStatus: 'current' as const,
  lastReviewedAt: '2026-06-10T09:00:00Z',
  nextReviewAt: '2026-09-10T09:00:00Z',
  reviewIntervalDays: 90,
  reviewedBy: 'demo operator',
}

export const demoExpansionUsers: User[] = [
  {
    id: 'usr-careplus-drjones', workspaceId: 'ws-careplus', displayName: 'Dr. Meera Jones', username: 'm.jones',
    department: 'Clinical', role: 'Lead Practitioner', email: 'm.jones@careplus.example', siteId: 'site-careplus-practice',
    locationId: 'loc-careplus-reception', assetIds: ['ast-careplus-frontdesk-pc'], serviceIds: ['srv-careplus-patient-admin'],
    accessNotes: 'Full access to patient administration. MFA enforced.', supportNotes: 'Primary approver for clinical system changes.',
    qualityScore: 88, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-careplus-nurse-amy', workspaceId: 'ws-careplus', displayName: 'Amy Verhoeven', username: 'a.verhoeven',
    department: 'Clinical', role: 'Practice Nurse', email: 'a.verhoeven@careplus.example', siteId: 'site-careplus-practice',
    locationId: 'loc-careplus-reception', assetIds: [], serviceIds: ['srv-careplus-patient-admin'],
    accessNotes: 'Standard clinical user. No admin rights.', supportNotes: 'Reports intermittent Wi-Fi in the back consultation room.',
    qualityScore: 80, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-careplus-office-mgr', workspaceId: 'ws-careplus', displayName: 'Pieter De Vos', username: 'p.devos',
    department: 'Administration', role: 'Office Manager', email: 'p.devos@careplus.example', siteId: 'site-careplus-practice',
    locationId: 'loc-careplus-server', assetIds: [], serviceIds: ['srv-careplus-backup', 'srv-careplus-print'],
    accessNotes: 'Billing and vendor contact. Local admin on reception PCs.', supportNotes: 'Main day-to-day IT contact for the practice.',
    qualityScore: 84, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-internal-helpdesk', workspaceId: 'ws-internal', displayName: 'Sara Nakamura', username: 's.nakamura',
    department: 'Service Desk', role: 'Helpdesk Engineer', email: 's.nakamura@internal.example', siteId: 'site-internal-ops',
    locationId: 'loc-internal-ops-desk', assetIds: ['ast-internal-admin-ws'], serviceIds: ['srv-internal-docs'],
    accessNotes: 'Tier 1 support. RMM operator access.', supportNotes: 'Owns first-response for internal tickets.',
    qualityScore: 82, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-internal-netadmin', workspaceId: 'ws-internal', displayName: 'Tom Baert', username: 't.baert',
    department: 'Infrastructure', role: 'Network Administrator', email: 't.baert@internal.example', siteId: 'site-internal-ops',
    locationId: 'loc-internal-ops-desk', assetIds: [], serviceIds: ['srv-internal-backup-review'],
    accessNotes: 'Firewall and switch administration. Break-glass credentials in vault.', supportNotes: 'Escalation point for network incidents.',
    qualityScore: 86, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-nova-partner', workspaceId: 'ws-nova', displayName: 'Sophie Laurent', username: 's.laurent',
    department: 'Partners', role: 'Managing Partner', email: 's.laurent@nova.example', siteId: '', locationId: '',
    assetIds: [], serviceIds: [], accessNotes: 'Executive sponsor. Read-only on shared drives.',
    supportNotes: 'Sign-off required for security policy changes.', qualityScore: 78, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-demo-tech', workspaceId: 'ws-demo', displayName: 'Jordan Lee', username: 'j.lee',
    department: 'Managed Services', role: 'Field Technician', email: 'j.lee@sample-msp.example', siteId: 'site-demo-managed-client',
    locationId: 'loc-demo-client-it', assetIds: [], serviceIds: ['srv-demo-monitoring'],
    accessNotes: 'Sample technician account for onboarding practice.', supportNotes: 'Use this account to practise editing records.',
    qualityScore: 75, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-acme-warehouse-lead', workspaceId: 'ws-acme', displayName: 'Lars Peeters', username: 'l.peeters',
    department: 'Warehouse Operations', role: 'Shift Lead', email: 'l.peeters@acme-logistics.example', siteId: 'site-acme-wh', locationId: 'loc-acme-wh-zoneb',
    assetIds: ['ast-acme-handheld-07'], serviceIds: ['srv-acme-wms'], accessNotes: 'WMS supervisor role; no infrastructure administration.',
    supportNotes: 'First operational contact for scanner and label-printing incidents.', qualityScore: 86, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-nova-compliance', workspaceId: 'ws-nova', displayName: 'Elise Van Damme', username: 'e.vandamme',
    department: 'Compliance', role: 'Compliance Officer', email: 'e.vandamme@nova.example', siteId: 'site-nova-hq', locationId: 'loc-nova-office214',
    assetIds: ['ast-nova-laptop-compliance'], serviceIds: ['srv-nova-dms'], accessNotes: 'Read access to audit exports; MFA and managed-device policy enforced.',
    supportNotes: 'Approves retention and secure-access changes.', qualityScore: 88, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-careplus-reception', workspaceId: 'ws-careplus', displayName: 'Nora Willems', username: 'n.willems',
    department: 'Reception', role: 'Medical Secretary', email: 'n.willems@careplus.example', siteId: 'site-careplus-practice', locationId: 'loc-careplus-reception',
    assetIds: ['ast-careplus-frontdesk-pc'], serviceIds: ['srv-careplus-patient-admin', 'srv-careplus-print'], accessNotes: 'Standard reception profile; no local administrator rights.',
    supportNotes: 'Primary contact for appointment, print and shared-mailbox issues.', qualityScore: 87, ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'usr-internal-security', workspaceId: 'ws-internal', displayName: 'Milan Verhoeven', username: 'm.verhoeven',
    department: 'Security', role: 'Security Engineer', email: 'm.verhoeven@internal.example', siteId: 'site-internal-ops', locationId: 'loc-internal-ops-desk',
    assetIds: ['ast-internal-security-ws'], serviceIds: ['srv-internal-siem', 'srv-internal-ad'], accessNotes: 'Privileged access via separate admin identity and MFA.',
    supportNotes: 'Owns incident escalation and quarterly access reviews.', qualityScore: 90, ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionAssets: Asset[] = [
  {
    id: 'ast-careplus-server01', workspaceId: 'ws-careplus', siteId: 'site-careplus-practice', locationId: 'loc-careplus-server',
    name: 'CarePlus App Server', assetType: 'Server', brand: 'Dell', model: 'PowerEdge T350', serialNumber: 'CP-SRV-8841',
    assetTag: 'CP-SRV-01', status: 'in_use', ipAddress: '10.20.0.10', macAddress: 'B4:2E:99:10:22:01',
    serviceIds: ['srv-careplus-patient-admin', 'srv-careplus-backup'], procedureIds: [], knownIssueIds: ['ki-careplus-backup-warning'],
    notes: 'Hosts the on-prem patient administration application and nightly backup agent.', qualityScore: 82, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-careplus-firewall', workspaceId: 'ws-careplus', siteId: 'site-careplus-practice', locationId: 'loc-careplus-server',
    name: 'CarePlus Firewall', assetType: 'Firewall', brand: 'Fortinet', model: 'FortiGate 40F', serialNumber: 'FG40F-CP-2231',
    assetTag: 'CP-FW-01', status: 'in_use', ipAddress: '10.20.0.1', macAddress: '90:6C:AC:CP:00:01',
    serviceIds: [], procedureIds: [], knownIssueIds: [], notes: 'Perimeter firewall with IPsec VPN for remote practitioners.',
    qualityScore: 79, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-careplus-ap01', workspaceId: 'ws-careplus', siteId: 'site-careplus-practice', locationId: 'loc-careplus-reception',
    name: 'Reception Access Point', assetType: 'Access Point', brand: 'Ubiquiti', model: 'U6-Pro', serialNumber: 'U6P-CP-0097',
    assetTag: 'CP-AP-01', status: 'in_use', ipAddress: '10.20.10.5', macAddress: 'FC:EC:DA:CP:AP:01',
    serviceIds: [], procedureIds: [], knownIssueIds: ['ki-careplus-wifi-deadzone'], notes: 'Covers reception and waiting area. Back consultation room has weak coverage.',
    qualityScore: 74, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-internal-nas', workspaceId: 'ws-internal', siteId: 'site-internal-ops', locationId: 'loc-internal-ops-desk',
    name: 'Ops Backup NAS', assetType: 'NAS', brand: 'Synology', model: 'RS1221+', serialNumber: 'SYN-INT-4410',
    assetTag: 'INT-NAS-01', status: 'in_use', ipAddress: '10.50.0.20', macAddress: '00:11:32:INT:NA:01',
    serviceIds: ['srv-internal-backup-review'], procedureIds: [], knownIssueIds: [], notes: 'Holds internal documentation backups and RMM images.',
    qualityScore: 83, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-demo-switch', workspaceId: 'ws-demo', siteId: 'site-demo-managed-client', locationId: 'loc-demo-client-it',
    name: 'Sample Core Switch', assetType: 'Switch', brand: 'Cisco', model: 'CBS350-24T', serialNumber: 'DEMO-SW-0001',
    assetTag: 'DEMO-SW-01', status: 'in_use', ipAddress: '192.168.50.2', macAddress: '00:1A:2B:DE:MO:01',
    serviceIds: ['srv-demo-monitoring'], procedureIds: [], knownIssueIds: [], notes: 'Sample managed switch for onboarding exercises.',
    qualityScore: 77, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-acme-handheld-07', workspaceId: 'ws-acme', siteId: 'site-acme-wh', locationId: 'loc-acme-wh-zoneb', name: 'Warehouse Scanner 07',
    assetType: 'Mobile Computer', brand: 'Zebra', model: 'TC53', serialNumber: 'DEMO-ZTC53-007', assetTag: 'ACME-HH-007', status: 'in_use',
    ipAddress: '10.30.20.47', macAddress: '02:42:AC:30:20:47', serviceIds: ['srv-acme-wms'], procedureIds: [], knownIssueIds: [],
    notes: 'Fictional but operationally realistic handheld used for picking and stock movements; enrolled in MDM.', qualityScore: 91, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-acme-label-printer-03', workspaceId: 'ws-acme', siteId: 'site-acme-wh', locationId: 'loc-acme-wh-zoneb', name: 'Shipping Label Printer 03',
    assetType: 'Printer', brand: 'Zebra', model: 'ZT411', serialNumber: 'DEMO-ZT411-003', assetTag: 'ACME-PRN-003', status: 'in_use',
    ipAddress: '10.30.20.83', macAddress: '02:42:AC:30:20:83', serviceIds: ['srv-acme-print'], procedureIds: [], knownIssueIds: [],
    notes: 'Fictional thermal printer at outbound packing lane 3 with reserved address.', qualityScore: 89, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-nova-laptop-compliance', workspaceId: 'ws-nova', siteId: 'site-nova-hq', locationId: 'loc-nova-office214', name: 'Compliance Laptop',
    assetType: 'Laptop', brand: 'Lenovo', model: 'ThinkPad T14 Gen 5', serialNumber: 'DEMO-NOVA-T14-014', assetTag: 'NOVA-LT-014', status: 'in_use',
    ipAddress: '', macAddress: '', serviceIds: ['srv-nova-dms'], procedureIds: [], knownIssueIds: [],
    notes: 'Fictional managed Windows 11 endpoint with BitLocker, EDR and conditional-access compliance.', qualityScore: 92, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-nova-backup-nas', workspaceId: 'ws-nova', siteId: 'site-nova-hq', locationId: 'loc-nova-server', name: 'Local Backup NAS',
    assetType: 'NAS', brand: 'Synology', model: 'DS923+', serialNumber: 'DEMO-NOVA-NAS-01', assetTag: 'NOVA-NAS-01', status: 'in_use',
    ipAddress: '172.16.10.20', macAddress: '02:42:AC:16:10:20', serviceIds: ['srv-nova-backup'], procedureIds: [], knownIssueIds: [],
    notes: 'Fictional encrypted local backup tier; cloud copy and quarterly restore tests are documented separately.', qualityScore: 90, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-careplus-switch', workspaceId: 'ws-careplus', siteId: 'site-careplus-practice', locationId: 'loc-careplus-server', name: 'Practice PoE Switch',
    assetType: 'Switch', brand: 'Aruba', model: 'Instant On 1930 24G PoE', serialNumber: 'DEMO-CP-SW-01', assetTag: 'CP-SW-01', status: 'in_use',
    ipAddress: '10.20.0.2', macAddress: '02:42:AC:20:00:02', serviceIds: ['srv-careplus-patient-admin', 'srv-careplus-print'], procedureIds: [], knownIssueIds: [],
    notes: 'Fictional PoE access switch for practice endpoints and wireless access points.', qualityScore: 88, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-careplus-backup-nas', workspaceId: 'ws-careplus', siteId: 'site-careplus-practice', locationId: 'loc-careplus-server', name: 'Clinical Backup NAS',
    assetType: 'NAS', brand: 'Synology', model: 'DS1522+', serialNumber: 'DEMO-CP-NAS-01', assetTag: 'CP-NAS-01', status: 'maintenance',
    ipAddress: '10.20.0.15', macAddress: '02:42:AC:20:00:15', serviceIds: ['srv-careplus-backup'], procedureIds: ['proc-careplus-backup-verify'], knownIssueIds: ['ki-careplus-backup-warning'],
    notes: 'Fictional replacement backup target undergoing restore validation before production cutover.', qualityScore: 85, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-internal-security-ws', workspaceId: 'ws-internal', siteId: 'site-internal-ops', locationId: 'loc-internal-ops-desk', name: 'Security Admin Workstation',
    assetType: 'Workstation', brand: 'Dell', model: 'Precision 3680', serialNumber: 'DEMO-INT-SEC-01', assetTag: 'INT-WS-SEC-01', status: 'in_use',
    ipAddress: '10.50.99.31', macAddress: '02:42:AC:50:99:31', serviceIds: ['srv-internal-siem', 'srv-internal-ad'], procedureIds: [], knownIssueIds: [],
    notes: 'Fictional privileged-access workstation isolated on the management network.', qualityScore: 93, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ast-internal-ups', workspaceId: 'ws-internal', siteId: 'site-internal-ops', locationId: 'loc-internal-ops-desk', name: 'Operations Rack UPS',
    assetType: 'UPS', brand: 'APC', model: 'Smart-UPS 1500', serialNumber: 'DEMO-INT-UPS-01', assetTag: 'INT-UPS-01', status: 'in_use',
    ipAddress: '10.50.99.12', macAddress: '02:42:AC:50:99:12', serviceIds: ['srv-internal-backup-review'], procedureIds: [], knownIssueIds: [],
    notes: 'Fictional UPS with network monitoring and graceful NAS shutdown policy.', qualityScore: 88, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionServices: Service[] = [
  {
    id: 'srv-careplus-vpn', workspaceId: 'ws-careplus', name: 'Remote Access VPN', purpose: 'IPsec VPN for practitioners working from home.',
    criticality: 'high', owner: 'Pieter De Vos', dependencies: [], assetIds: ['ast-careplus-firewall'], procedureIds: [], knownIssueIds: [],
    escalation: 'Contact managed firewall vendor if tunnel is down.', notes: 'Split-tunnel; only patient admin traffic routed over VPN.',
    qualityScore: 80, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-careplus-email', workspaceId: 'ws-careplus', name: 'Microsoft 365 Email', purpose: 'Practice email and shared mailboxes.',
    criticality: 'medium', owner: 'Pieter De Vos', dependencies: [], assetIds: [], procedureIds: [], knownIssueIds: [],
    escalation: 'Microsoft 365 admin portal; escalate to MSP if tenant-wide.', notes: 'Shared mailbox reception@ used for appointment confirmations.',
    qualityScore: 82, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-internal-rmm', workspaceId: 'ws-internal', name: 'RMM Platform', purpose: 'Remote monitoring and management for all managed endpoints.',
    criticality: 'critical', owner: 'Sara Nakamura', dependencies: ['srv-internal-docs'], assetIds: ['ast-internal-admin-ws'], procedureIds: [], knownIssueIds: [],
    escalation: 'Vendor 24/7 support line for platform outages.', notes: 'Central console for patching, alerting and scripted remediation.',
    qualityScore: 85, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-internal-ad', workspaceId: 'ws-internal', name: 'Internal Active Directory', purpose: 'Identity and access for internal staff and lab systems.',
    criticality: 'high', owner: 'Tom Baert', dependencies: [], assetIds: [], procedureIds: [], knownIssueIds: ['ki-internal-vpn-unused'],
    escalation: 'Break-glass admin account in vault; two-person rule.', notes: 'Hybrid-joined to Entra ID for SSO.',
    qualityScore: 81, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-acme-wms', workspaceId: 'ws-acme', name: 'Warehouse Management System', purpose: 'Picking, receiving, stock movements and shipment confirmation.',
    criticality: 'critical', owner: 'Warehouse Operations', dependencies: ['Warehouse Wi-Fi', 'Label printing', 'ERP integration'], assetIds: ['ast-acme-handheld-07'], procedureIds: [], knownIssueIds: [],
    escalation: 'Shift lead, then application vendor for multi-user disruption.', notes: 'Fictional production service with 24/7 operational dependency.', qualityScore: 91, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-acme-print', workspaceId: 'ws-acme', name: 'Warehouse Label Printing', purpose: 'Print carrier and inventory labels at outbound packing lanes.',
    criticality: 'high', owner: 'Warehouse Operations', dependencies: ['srv-acme-wms'], assetIds: ['ast-acme-label-printer-03'], procedureIds: [], knownIssueIds: [],
    escalation: 'Use spare printer profile; escalate persistent queue failures to infrastructure support.', notes: 'Fictional print service with reserved-address printers.', qualityScore: 88, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-nova-dms', workspaceId: 'ws-nova', name: 'Document Management System', purpose: 'Secure client files, engagement records and retention-controlled working papers.',
    criticality: 'critical', owner: 'Sophie Laurent', dependencies: ['Microsoft 365 identity', 'Managed endpoints', 'Internet connectivity'], assetIds: ['ast-nova-laptop-compliance'], procedureIds: [], knownIssueIds: [],
    escalation: 'Compliance officer for access scope; software vendor for platform incidents.', notes: 'Fictional SaaS service with MFA, audit logging and retention policies.', qualityScore: 92, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-nova-backup', workspaceId: 'ws-nova', name: 'Endpoint and File Backup', purpose: 'Encrypted recovery points for local files and selected SaaS exports.',
    criticality: 'high', owner: 'Managed IT', dependencies: ['ast-nova-backup-nas', 'Cloud backup repository'], assetIds: ['ast-nova-backup-nas'], procedureIds: [], knownIssueIds: [],
    escalation: 'Managed IT backup queue; compliance officer for restore authorization.', notes: 'Fictional 3-2-1 backup design with quarterly restore validation.', qualityScore: 90, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'srv-internal-siem', workspaceId: 'ws-internal', name: 'Security Monitoring and SIEM', purpose: 'Centralize endpoint, identity, firewall and server security events.',
    criticality: 'high', owner: 'Milan Verhoeven', dependencies: ['srv-internal-ad', 'srv-internal-rmm'], assetIds: ['ast-internal-security-ws'], procedureIds: [], knownIssueIds: [],
    escalation: 'Security engineer, then incident commander for confirmed compromise.', notes: 'Fictional internal security service with 180-day searchable retention.', qualityScore: 91, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionProcedures: Procedure[] = [
  {
    id: 'proc-careplus-backup-verify', workspaceId: 'ws-careplus', title: 'Verify Nightly Patient DB Backup', category: 'Backup',
    purpose: 'Confirm the patient administration database backup completed and is restorable.', whenToUse: 'Every morning before the practice opens.',
    requirements: ['Access to backup console', 'App server RDP'], steps: [
      'Open the backup console and check last night’s job status.',
      'Confirm the patient DB job shows Success with a non-zero size.',
      'Spot-check the restore catalog can mount the latest recovery point.',
      'Log the result in the daily checklist.',
    ], verification: 'Backup job green and test mount succeeds.', escalation: 'If failed twice, contact Medisoft support and the office manager.',
    relatedAssetIds: ['ast-careplus-server01'], relatedServiceIds: ['srv-careplus-backup'], qualityScore: 84, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'proc-internal-onboarding', workspaceId: 'ws-internal', title: 'Onboard New Internal Engineer', category: 'Identity',
    purpose: 'Provision accounts, hardware and access for a new internal hire.', whenToUse: 'When HR confirms a new starter.',
    requirements: ['AD admin', 'RMM access', 'Asset stock'], steps: [
      'Create the AD account and assign the correct security groups.',
      'Enrol the laptop in RMM and apply the baseline policy.',
      'Grant least-privilege access to internal tools and document it.',
      'Hand over hardware and record the asset assignment.',
    ], verification: 'User can sign in with MFA and reach required tools.', escalation: 'Network admin for access issues; HR for role questions.',
    relatedAssetIds: ['ast-internal-admin-ws'], relatedServiceIds: ['srv-internal-ad', 'srv-internal-rmm'], qualityScore: 83, missingFields: [], ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionKnownIssues: KnownIssue[] = [
  {
    id: 'ki-careplus-backup-warning', workspaceId: 'ws-careplus', title: 'Patient DB backup occasionally warns on verify',
    linkedObjectIds: ['ast-careplus-server01', 'srv-careplus-backup'], symptoms: 'Nightly backup completes but the verify step logs an intermittent checksum warning.',
    impact: 'Risk that a recovery point is not restorable; undermines confidence in the patient DB backup.', workaround: 'Re-run the verify job manually; it usually succeeds on the second pass.',
    permanentFix: 'Move backup target to the new NAS volume and enable end-to-end verification.', status: 'workaround_available', procedureIds: ['proc-careplus-backup-verify'],
    lastObserved: '2026-06-28T06:10:00Z', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ki-careplus-wifi-deadzone', workspaceId: 'ws-careplus', title: 'Weak Wi-Fi in back consultation room',
    linkedObjectIds: ['ast-careplus-ap01'], symptoms: 'Staff report dropouts on tablets in the rear consultation room.',
    impact: 'Clinical staff cannot reliably access patient records at the point of care.', workaround: 'Use the wired dock in that room until coverage is improved.',
    permanentFix: 'Add a second access point or relocate the existing one.', status: 'investigating', procedureIds: [],
    lastObserved: '2026-06-24T14:00:00Z', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ki-internal-vpn-unused', workspaceId: 'ws-internal', title: 'Unused VPN profiles pending ISO audit',
    linkedObjectIds: ['srv-internal-ad'], symptoms: 'Several legacy VPN accounts have not authenticated in over 90 days.',
    impact: 'Stale accounts increase attack surface and will be flagged in the upcoming ISO audit.', workaround: 'Disable rather than delete pending owner confirmation.',
    permanentFix: 'Implement automated dormant-account disablement.', status: 'monitoring', procedureIds: [],
    lastObserved: '2026-06-20T10:00:00Z', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ki-nova-print', workspaceId: 'ws-nova', title: 'Reception printer drops off network',
    linkedObjectIds: [], symptoms: 'Shared reception printer periodically disappears from the print queue.',
    impact: 'Client-facing documents delayed during busy periods.', workaround: 'Power-cycle the printer and re-add the queue.',
    permanentFix: 'Assign a DHCP reservation and update firmware.', status: 'workaround_available', procedureIds: [],
    lastObserved: '2026-06-15T09:30:00Z', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'ki-demo-example', workspaceId: 'ws-demo', title: 'Sample issue: monitoring agent offline',
    linkedObjectIds: ['srv-demo-monitoring'], symptoms: 'The sample monitoring agent shows offline after a reboot.',
    impact: 'Demonstrates how a known issue links to a service and a procedure.', workaround: 'Restart the agent service.',
    permanentFix: 'Set the agent service to auto-start.', status: 'investigating', procedureIds: [],
    lastObserved: '2026-06-30T12:00:00Z', ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionVendors: Vendor[] = [
  {
    id: 'vendor-careplus-medisoft', workspaceId: 'ws-careplus', name: 'Medisoft Clinical Systems', vendorType: 'software',
    website: 'https://medisoft.example', supportUrl: 'https://support.medisoft.example', supportEmail: 'support@medisoft.example',
    supportPhone: '+32 3 555 0110', supportContactName: 'Medisoft Service Desk', supportContactRole: 'Application Support',
    supportHours: 'Mon-Fri 08:00-18:00', escalationPath: 'Service desk → Clinical support engineer → Account manager',
    accountReference: 'CP-MED-4471', credentialLocation: 'Vault: CarePlus / Medisoft', notes: 'Vendor for the patient administration application.',
    costEstimate: 4200, currency: 'EUR', billingCycle: 'annual', costCenter: 'Clinical IT', budgetOwner: 'Pieter De Vos',
    linkedAssetIds: ['ast-careplus-server01'], linkedServiceIds: ['srv-careplus-patient-admin'], linkedContractIds: ['contract-careplus-support'], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'vendor-careplus-isp', workspaceId: 'ws-careplus', name: 'Telenet Business', vendorType: 'internet_provider',
    website: 'https://telenet.example', supportUrl: 'https://telenet.example/support', supportEmail: 'business@telenet.example',
    supportPhone: '+32 15 555 0000', supportHours: '24/7', escalationPath: 'Business support → NOC',
    accountReference: 'TB-CAREPLUS-88', credentialLocation: 'Vault: CarePlus / ISP portal', notes: 'Primary internet line for the practice.',
    costEstimate: 89, currency: 'EUR', billingCycle: 'monthly', costCenter: 'Facilities', budgetOwner: 'Pieter De Vos',
    linkedAssetIds: ['ast-careplus-firewall'], linkedServiceIds: [], linkedContractIds: ['contract-careplus-internet'], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'vendor-internal-datto', workspaceId: 'ws-internal', name: 'Datto (Backup)', vendorType: 'service_provider',
    website: 'https://datto.example', supportUrl: 'https://support.datto.example', supportEmail: 'support@datto.example',
    supportPhone: '+1 888 555 0100', supportHours: '24/7', escalationPath: 'Support → TAM',
    accountReference: 'INT-DATTO-01', credentialLocation: 'Vault: Internal / Datto', notes: 'BCDR and backup platform for internal systems.',
    costEstimate: 320, currency: 'EUR', billingCycle: 'monthly', costCenter: 'Infrastructure', budgetOwner: 'Tom Baert',
    linkedAssetIds: ['ast-internal-nas'], linkedServiceIds: ['srv-internal-backup-review'], linkedContractIds: ['contract-internal-datto'], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'vendor-nova-isp', workspaceId: 'ws-nova', name: 'Proximus Enterprise', vendorType: 'internet_provider',
    website: 'https://proximus.example', supportUrl: 'https://proximus.example/support', supportEmail: 'enterprise@proximus.example',
    supportPhone: '+32 2 555 0202', supportHours: '24/7', escalationPath: 'Enterprise desk → NOC',
    accountReference: 'NOVA-PX-14', credentialLocation: 'Vault: Nova / ISP', notes: 'Leased line with static IP block.',
    costEstimate: 220, currency: 'EUR', billingCycle: 'monthly', costCenter: 'IT', budgetOwner: 'Sophie Laurent',
    linkedAssetIds: [], linkedServiceIds: [], linkedContractIds: [], ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'vendor-demo-generic', workspaceId: 'ws-demo', name: 'Sample Hardware Supplier', vendorType: 'hardware',
    website: 'https://sample-supplier.example', supportUrl: 'https://sample-supplier.example/support', supportEmail: 'rma@sample-supplier.example',
    supportPhone: '+1 555 010 0000', supportHours: 'Mon-Fri 09:00-17:00', escalationPath: 'RMA desk → Account manager',
    accountReference: 'DEMO-HW-01', credentialLocation: 'Vault: Sample / Supplier', notes: 'Sample vendor record for training.',
    linkedAssetIds: ['ast-demo-switch'], linkedServiceIds: [], linkedContractIds: [], ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionLicenses: License[] = [
  {
    id: 'license-careplus-m365', workspaceId: 'ws-careplus', name: 'Microsoft 365 Business Premium', vendorId: 'vendor-careplus-isp',
    licenseType: 'subscription', productName: 'Microsoft 365 Business Premium', seatCount: 12, assignedUserIds: ['usr-careplus-drjones', 'usr-careplus-office-mgr'],
    linkedAssetIds: [], linkedServiceIds: ['srv-careplus-email'], renewalDate: '2027-02-01', expiryDate: '2027-02-01',
    costNotes: 'Billed annually per seat.', costEstimate: 2880, currency: 'EUR', billingCycle: 'annual', costCenter: 'Clinical IT', budgetOwner: 'Pieter De Vos',
    portalUrl: 'https://admin.microsoft.com', licenseLocation: 'Microsoft 365 admin center', notes: 'Includes Defender and Intune for device management.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'license-careplus-emr', workspaceId: 'ws-careplus', name: 'Medisoft EMR Licence', vendorId: 'vendor-careplus-medisoft',
    licenseType: 'perpetual', productName: 'Medisoft EMR', seatCount: 8, assignedUserIds: ['usr-careplus-drjones', 'usr-careplus-nurse-amy'],
    linkedAssetIds: ['ast-careplus-server01'], linkedServiceIds: ['srv-careplus-patient-admin'], renewalDate: '2027-01-15', expiryDate: '2099-01-01',
    costNotes: 'Perpetual with annual maintenance.', costEstimate: 4200, currency: 'EUR', billingCycle: 'annual', costCenter: 'Clinical IT', budgetOwner: 'Pieter De Vos',
    portalUrl: 'https://portal.medisoft.example', licenseLocation: 'Vault: CarePlus / Medisoft', notes: 'Concurrent-seat licensing model.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'license-internal-m365', workspaceId: 'ws-internal', name: 'Microsoft 365 E3', vendorId: 'vendor-internal-datto',
    licenseType: 'subscription', productName: 'Microsoft 365 E3', seatCount: 25, assignedUserIds: ['usr-internal-helpdesk', 'usr-internal-netadmin'],
    linkedAssetIds: [], linkedServiceIds: ['srv-internal-ad'], renewalDate: '2026-12-01', expiryDate: '2026-12-01',
    costNotes: 'Enterprise agreement.', costEstimate: 9000, currency: 'EUR', billingCycle: 'annual', costCenter: 'Infrastructure', budgetOwner: 'Tom Baert',
    portalUrl: 'https://admin.microsoft.com', licenseLocation: 'Microsoft 365 admin center', notes: 'Covers internal staff and lab identities.', ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionContracts: Contract[] = [
  {
    id: 'contract-careplus-support', workspaceId: 'ws-careplus', name: 'Medisoft Application Support', vendorId: 'vendor-careplus-medisoft',
    contractType: 'support', startDate: '2025-02-01', endDate: '2027-01-31', renewalDate: '2027-01-01', supportLevel: '8x5 Business Hours',
    slaNotes: 'P1 response 4h, resolution target next business day.', contactNotes: 'Log tickets via the Medisoft portal; phone for P1.',
    escalationContactName: 'Medisoft Account Manager', escalationContactEmail: 'accounts@medisoft.example', escalationContactPhone: '+32 3 555 0111',
    escalationWindow: 'Business hours', escalationInstructions: 'Reference CP-MED-4471 and the affected practice.', costEstimate: 4200, currency: 'EUR',
    billingCycle: 'annual', costCenter: 'Clinical IT', budgetOwner: 'Pieter De Vos', documentAttachmentIds: [], linkedAssetIds: ['ast-careplus-server01'],
    linkedServiceIds: ['srv-careplus-patient-admin'], notes: 'Covers the patient administration application only.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'contract-careplus-internet', workspaceId: 'ws-careplus', name: 'Telenet Business Internet', vendorId: 'vendor-careplus-isp',
    contractType: 'internet_line', startDate: '2024-06-01', endDate: '2027-05-31', renewalDate: '2027-04-01', supportLevel: '24/7 NOC',
    slaNotes: '99.9% availability, 8h repair target.', contactNotes: 'Business support line, account TB-CAREPLUS-88.',
    escalationWindow: '24/7', escalationInstructions: 'Quote the circuit ID from the router label.', costEstimate: 1068, currency: 'EUR',
    billingCycle: 'annual', costCenter: 'Facilities', budgetOwner: 'Pieter De Vos', documentAttachmentIds: [], linkedAssetIds: ['ast-careplus-firewall'],
    linkedServiceIds: [], notes: '100/40 Mbps business line with static IP.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'contract-internal-datto', workspaceId: 'ws-internal', name: 'Datto BCDR Managed Service', vendorId: 'vendor-internal-datto',
    contractType: 'managed_service', startDate: '2025-01-01', endDate: '2026-12-31', renewalDate: '2026-11-01', supportLevel: '24/7 Priority',
    slaNotes: 'Continuous backup with 1h RPO for critical systems.', contactNotes: 'Support portal; TAM for escalations.',
    escalationContactName: 'Datto TAM', escalationContactEmail: 'tam@datto.example', escalationWindow: '24/7',
    escalationInstructions: 'Reference INT-DATTO-01.', costEstimate: 3840, currency: 'EUR', billingCycle: 'annual', costCenter: 'Infrastructure',
    budgetOwner: 'Tom Baert', documentAttachmentIds: [], linkedAssetIds: ['ast-internal-nas'], linkedServiceIds: ['srv-internal-backup-review'],
    notes: 'Immutable cloud copies enabled.', ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionNetworkObjects: NetworkObject[] = [
  {
    id: 'net-careplus-vlan-clinical', workspaceId: 'ws-careplus', name: 'VLAN 20 – Clinical', networkType: 'vlan', siteId: 'site-careplus-practice',
    locationId: 'loc-careplus-server', description: 'Clinical systems and staff devices.', status: 'active', vlanId: 20, cidr: '10.20.0.0/24',
    gateway: '10.20.0.1', dhcpEnabled: true, linkedAssetIds: ['ast-careplus-server01', 'ast-careplus-firewall'], linkedServiceIds: ['srv-careplus-patient-admin'],
    linkedLocationIds: [], linkedVendorIds: [], linkedContractIds: [], linkedKnownIssueIds: [], notes: 'Segregated from guest Wi-Fi.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'net-careplus-fw', workspaceId: 'ws-careplus', name: 'FortiGate 40F', networkType: 'firewall', siteId: 'site-careplus-practice',
    locationId: 'loc-careplus-server', description: 'Perimeter firewall and VPN concentrator.', status: 'active', ipAddress: '10.20.0.1',
    linkedAssetIds: ['ast-careplus-firewall'], linkedServiceIds: ['srv-careplus-vpn'], linkedLocationIds: [], linkedVendorIds: ['vendor-careplus-isp'],
    linkedContractIds: ['contract-careplus-internet'], linkedKnownIssueIds: [], notes: 'IPsec VPN for remote practitioners.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'net-careplus-ssid', workspaceId: 'ws-careplus', name: 'SSID CarePlus-Clinical', networkType: 'ssid', siteId: 'site-careplus-practice',
    locationId: 'loc-careplus-reception', description: 'WPA2-Enterprise clinical wireless.', status: 'active', dnsName: 'CarePlus-Clinical',
    linkedAssetIds: ['ast-careplus-ap01'], linkedServiceIds: [], linkedLocationIds: [], linkedVendorIds: [], linkedContractIds: [],
    linkedKnownIssueIds: ['ki-careplus-wifi-deadzone'], notes: 'Certificate-based auth via RADIUS.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'net-internal-vlan-mgmt', workspaceId: 'ws-internal', name: 'VLAN 99 – Management', networkType: 'vlan', siteId: 'site-internal-ops',
    locationId: 'loc-internal-ops-desk', description: 'Out-of-band management network for infrastructure.', status: 'active', vlanId: 99, cidr: '10.50.99.0/24',
    gateway: '10.50.99.1', dhcpEnabled: false, linkedAssetIds: ['ast-internal-nas'], linkedServiceIds: [], linkedLocationIds: [],
    linkedVendorIds: [], linkedContractIds: [], linkedKnownIssueIds: [], notes: 'Restricted to network admins.', ...review, createdAt: now, updatedAt: now,
  },
  {
    id: 'net-nova-vlan-staff', workspaceId: 'ws-nova', name: 'VLAN 10 – Staff', networkType: 'vlan', description: 'Accountancy staff workstations.',
    status: 'active', vlanId: 10, cidr: '172.16.10.0/24', gateway: '172.16.10.1', dhcpEnabled: true, linkedAssetIds: [], linkedServiceIds: [],
    linkedLocationIds: [], linkedVendorIds: ['vendor-nova-isp'], linkedContractIds: [], linkedKnownIssueIds: ['ki-nova-print'], notes: 'Wired staff network.', ...review, createdAt: now, updatedAt: now,
  },
]

export const demoExpansionCaptureNotes: CaptureNote[] = [
  {
    id: 'cap-careplus-backup', workspaceId: 'ws-careplus', title: 'Backup verify warning again', rawText: 'Verify step warned again this morning, re-ran and it passed. Consider moving target to the new NAS.',
    captureType: 'known_issue_candidate', status: 'inbox', linkedObjectIds: ['ast-careplus-server01'], suggestedTargetType: 'known_issue', createdAt: now, updatedAt: now,
  },
  {
    id: 'cap-internal-audit', workspaceId: 'ws-internal', title: 'ISO audit prep', rawText: 'Pull list of VPN accounts inactive >90 days before the audit. Disable, do not delete.',
    captureType: 'review_reminder', status: 'inbox', linkedObjectIds: ['srv-internal-ad'], suggestedTargetType: 'review', createdAt: now, updatedAt: now,
  },
]

export const demoExpansionDocuments: Document[] = [
  {
    id: 'doc-careplus-handover', workspaceId: 'ws-careplus', title: 'CarePlus Practice Handover', documentType: 'workspace handover', scopeType: 'full workspace',
    status: 'generated', content: '# CarePlus Practice Handover\n\nKey systems: patient administration (Medisoft), Microsoft 365 email, on-prem app server and Fortinet firewall.\n\nDaily checks: verify the nightly patient DB backup. Escalate repeated failures to Medisoft and the office manager.\n\nKnown risks: intermittent backup verify warning; weak Wi-Fi in the rear consultation room.',
    generatedAt: now, sourceVersion: 'demo-1', relatedObjectIds: ['srv-careplus-patient-admin', 'ast-careplus-server01'], createdAt: now, updatedAt: now,
  },
]

export const demoExpansionSavedViews: SavedView[] = [
  {
    id: 'view-careplus-renewals', workspaceId: 'ws-careplus', name: 'Upcoming renewals', description: 'Licences and contracts due for renewal.',
    filters: { objectTypes: ['License', 'Contract'], renewalStates: ['due_soon', 'overdue'] }, sort: 'renewal-asc', createdAt: now, updatedAt: now,
  },
  {
    id: 'view-internal-review', workspaceId: 'ws-internal', name: 'Needs review', description: 'Internal records flagged for review before the audit.',
    filters: { needsReviewOnly: true }, sort: 'updated-desc', createdAt: now, updatedAt: now,
  },
]
