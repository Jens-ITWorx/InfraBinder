export type ReviewStatus = 'current' | 'needs_review' | 'stale' | 'unknown';

export interface ReviewMetadata {
  reviewStatus?: ReviewStatus;
  lastReviewedAt?: string;
  nextReviewAt?: string;
  reviewIntervalDays?: number;
  reviewedBy?: string;
}

export interface TaggedEntity {
  tagIds?: string[];
}

export interface Tag {
  id: string;
  workspaceId: string;
  name: string;
  color?: string;
  variant?: 'slate' | 'red' | 'amber' | 'green' | 'blue' | 'indigo';
  description: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

export interface SavedView {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  filters: {
    query?: string;
    objectTypes?: string[];
    archived?: string;
    needsReviewOnly?: boolean;
    missingInfoOnly?: boolean;
    tagIds?: string[];
    renewalStates?: string[];
    attachmentPresent?: boolean;
    openCapturesOnly?: boolean;
    networkTypes?: string[];
  };
  sort?: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

export interface AuditEvent {
  id: string;
  workspaceId: string;
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'archive' | 'restore' | 'review' | 'import' | 'reset' | 'export' | 'procedure_run' | 'capture_create' | 'capture_update' | 'capture_processed' | 'capture_dismissed';
  timestamp: string;
  actor: string;
  summary: string;
}

export interface Workspace extends ReviewMetadata {
  id: string;
  name: string;
  type: 'customer' | 'internal' | 'lab' | 'demo';
  description: string;
  supportLevel: string;
  qualityScore: number;
  attentionSummary: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

export interface Site extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  name: string;
  type: string;
  address: string;
  primaryContact?: string;
  notes: string;
  assetIds?: string[];
  serviceIds?: string[];
  /** Parts of assetIds and serviceIds that follow from where assets are placed. */
  derivedAssetIds?: string[];
  derivedServiceIds?: string[];
  qualityScore?: number;
  missingFields?: string[];
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Location extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  siteId: string;
  name: string;
  type: string;
  floor?: string;
  room?: string;
  notes: string;
  assetIds?: string[];
  serviceIds?: string[];
  /** Parts of assetIds and serviceIds that follow from where assets are placed. */
  derivedAssetIds?: string[];
  derivedServiceIds?: string[];
  knownIssueIds?: string[];
  procedureIds?: string[];
  qualityScore?: number;
  missingFields?: string[];
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface User extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  displayName: string;
  username: string;
  department: string;
  role: string;
  email: string;
  siteId: string;
  locationId: string;
  assetIds: string[];
  serviceIds: string[];
  accessNotes: string;
  supportNotes: string;
  qualityScore: number;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Asset extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  siteId: string;
  locationId: string;
  name: string;
  assetType: string;
  brand: string;
  model: string;
  serialNumber: string;
  assetTag: string;
  status: 'in_use' | 'stock' | 'maintenance' | 'decommissioned';
  /** Set when the asset sits in a rack; left empty when nobody recorded it. */
  rackMounted?: boolean;
  assignedUserId?: string;
  ipAddress: string;
  macAddress: string;
  serviceIds: string[];
  procedureIds: string[];
  knownIssueIds: string[];
  notes: string;
  qualityScore: number;
  missingFields: string[];
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Service extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  name: string;
  purpose: string;
  criticality: 'low' | 'medium' | 'high' | 'critical';
  owner: string;
  dependencies: string[];
  assetIds: string[];
  procedureIds: string[];
  knownIssueIds: string[];
  escalation?: string;
  escalationOwner?: string;
  escalationEmail?: string;
  escalationPhone?: string;
  escalationHours?: string;
  notes: string;
  qualityScore: number;
  missingFields: string[];
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Procedure extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  title: string;
  category: string;
  purpose: string;
  whenToUse: string;
  requirements: string[];
  steps: string[];
  structuredSteps?: ProcedureStep[];
  verification: string;
  escalation: string;
  relatedAssetIds: string[];
  relatedServiceIds: string[];
  qualityScore: number;
  missingFields: string[];
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export type ProcedureStepType =
  | 'instruction'
  | 'check'
  | 'decision'
  | 'warning'
  | 'command'
  | 'verification'
  | 'rollback'
  | 'escalation'
  | 'note';

export interface ProcedureStep {
  id: string;
  type: ProcedureStepType;
  text: string;
  notes?: string;
}

export type ProcedureRunStatus = 'in_progress' | 'completed' | 'cancelled';
export type ProcedureRunStepStatus = 'pending' | 'done' | 'skipped' | 'failed';

export interface ProcedureRunStep {
  stepId: string;
  type: ProcedureStepType;
  text: string;
  status: ProcedureRunStepStatus;
  notes?: string;
  completedAt?: string;
}

export interface ProcedureRun {
  id: string;
  workspaceId: string;
  procedureId: string;
  procedureTitle: string;
  status: ProcedureRunStatus;
  createdAt: string;
  startedAt: string;
  startedBy: string;
  updatedAt: string;
  completedAt?: string;
  runNotes?: string;
  verificationNotes?: string;
  /** Steps without a result when somebody confirmed that the run was complete anyway. */
  confirmedOpenStepIds?: string[];
  steps: ProcedureRunStep[];
  archivedAt?: string;
}

export type CommandSnippetPlatform = 'windows' | 'powershell' | 'linux' | 'docker' | 'network' | 'dns' | 'ad' | 'other';
export type CommandSnippetRiskLevel = 'low' | 'medium' | 'high';

export interface CommandSnippet extends TaggedEntity {
  id: string;
  workspaceId: string;
  title: string;
  platform: CommandSnippetPlatform;
  command: string;
  description: string;
  riskLevel: CommandSnippetRiskLevel;
  relatedProcedureIds: string[];
  relatedServiceIds: string[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

export interface KnownIssue extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  title: string;
  linkedObjectIds: string[];
  symptoms: string;
  impact: string;
  workaround: string;
  permanentFix: string;
  status: 'investigating' | 'workaround_available' | 'resolved' | 'monitoring';
  procedureIds: string[];
  lastObserved: string;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Vendor extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  name: string;
  vendorType: 'hardware' | 'software' | 'service_provider' | 'internet_provider' | 'support_partner' | 'other';
  website: string;
  supportUrl: string;
  supportEmail: string;
  supportPhone: string;
  supportContactName?: string;
  supportContactRole?: string;
  supportHours?: string;
  escalationPath?: string;
  accountReference: string;
  credentialLocation: string;
  notes: string;
  costEstimate?: number;
  currency?: string;
  billingCycle?: string;
  costCenter?: string;
  budgetOwner?: string;
  linkedAssetIds: string[];
  linkedServiceIds: string[];
  linkedContractIds: string[];
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface License extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  name: string;
  vendorId?: string;
  licenseType: 'subscription' | 'perpetual' | 'trial' | 'open_source' | 'volume' | 'oem' | 'other';
  productName: string;
  seatCount: number;
  assignedUserIds: string[];
  linkedAssetIds: string[];
  linkedServiceIds: string[];
  renewalDate: string;
  expiryDate: string;
  costNotes: string;
  costEstimate?: number;
  currency?: string;
  billingCycle?: string;
  costCenter?: string;
  budgetOwner?: string;
  portalUrl: string;
  licenseLocation: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Contract extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  name: string;
  vendorId?: string;
  contractType: 'support' | 'warranty' | 'maintenance' | 'internet_line' | 'software_subscription' | 'managed_service' | 'other';
  startDate: string;
  endDate: string;
  renewalDate: string;
  supportLevel: string;
  slaNotes: string;
  contactNotes: string;
  escalationContactName?: string;
  escalationContactEmail?: string;
  escalationContactPhone?: string;
  escalationWindow?: string;
  escalationInstructions?: string;
  costEstimate?: number;
  currency?: string;
  billingCycle?: string;
  costCenter?: string;
  budgetOwner?: string;
  documentAttachmentIds: string[];
  linkedAssetIds: string[];
  linkedServiceIds: string[];
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export type NetworkObjectType =
  | 'vlan'
  | 'subnet'
  | 'dhcp_scope'
  | 'dns_zone'
  | 'switch'
  | 'switch_port'
  | 'patch_panel'
  | 'patch_port'
  | 'firewall'
  | 'access_point'
  | 'ssid'
  | 'internet_line'
  | 'other';

export interface NetworkObject extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  name: string;
  networkType: NetworkObjectType;
  siteId?: string;
  locationId?: string;
  description: string;
  status: 'active' | 'planned' | 'deprecated' | 'unknown';
  vlanId?: number;
  cidr?: string;
  gateway?: string;
  dhcpEnabled?: boolean;
  dnsName?: string;
  ipAddress?: string;
  macAddress?: string;
  portLabel?: string;
  parentNetworkObjectId?: string;
  /** Explicit far end of a cable, e.g. the switch port a patch port runs to. */
  connectedNetworkObjectId?: string;
  linkedAssetIds: string[];
  linkedServiceIds: string[];
  linkedLocationIds: string[];
  linkedVendorIds: string[];
  linkedContractIds: string[];
  linkedKnownIssueIds: string[];
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface IpAddressRecord extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  ipAddress: string;
  status: 'used' | 'reserved' | 'available' | 'unknown' | 'conflict';
  subnetId?: string;
  linkedAssetId?: string;
  linkedNetworkObjectId?: string;
  linkedServiceIds: string[];
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Rack extends ReviewMetadata, TaggedEntity {
  id: string;
  workspaceId: string;
  siteId: string;
  locationId: string;
  name: string;
  heightU: number;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface RackUnit {
  id: string;
  workspaceId: string;
  rackId: string;
  unit: number;
  linkedAssetId?: string;
  label: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface Document extends TaggedEntity {
  id: string;
  workspaceId: string;
  title: string;
  type?: string;
  scope?: string;
  status?: 'draft' | 'generated' | 'reviewed' | 'approved' | 'stale' | 'archived';
  documentType: string;
  scopeType: string;
  scopeId?: string;
  content: string;
  generatedAt: string;
  reviewedAt?: string;
  approvedAt?: string;
  staleReason?: string;
  sourceVersion: string;
  relatedObjectIds: string[];
  /** The choices this document was generated with, so regenerating repeats them. */
  generationOptions?: {
    detailLevel: 'compact' | 'standard' | 'extended';
    includeRelations: boolean;
    includeKnownIssues: boolean;
    includeProcedures: boolean;
    includeMissingInfo: boolean;
    includeSupportNotes: boolean;
    includeNetworkSummary: boolean;
    templateId?: string;
  };
  packId?: string;
  createdAt: string;
  updatedAt?: string;
  archivedAt?: string;
}

export interface DocumentVersion {
  id: string;
  workspaceId: string;
  documentId: string;
  versionNumber: number;
  content: string;
  createdAt: string;
  createdBy: string;
  sourceScope: string;
  sourceHash?: string;
  notes?: string;
}

export interface PackExport {
  id: string;
  workspaceId: string;
  packType: string;
  title: string;
  fileNames: string[];
  generatedAt: string;
  scopeType: string;
  scopeId?: string;
  templateId?: string;
  metadata: {
    includedCount: number;
    excludedCount: number;
    folderName?: string;
    scopeLabel?: string;
  };
  createdAt: string;
  updatedAt?: string;
  archivedAt?: string;
}

export type CaptureStatus = 'inbox' | 'triaged' | 'waiting' | 'ready_to_convert' | 'processed' | 'dismissed';

export interface CaptureNote extends TaggedEntity {
  id: string;
  workspaceId: string;
  title?: string;
  rawText: string;
  captureType: 'raw_note' | 'asset_info' | 'known_issue_candidate' | 'procedure_idea' | 'service_note' | 'location_note' | 'review_reminder';
  status: CaptureStatus;
  linkedObjectIds: string[];
  suggestedTargetType?: 'asset' | 'user' | 'service' | 'procedure' | 'known_issue' | 'location' | 'network' | 'review';
  createdAt?: string;
  updatedAt?: string;
  processedAt?: string;
  archivedAt?: string;
}

export type AttachmentLinkedObjectType = 'workspace' | 'site' | 'location' | 'asset' | 'user' | 'service' | 'procedure' | 'knownIssue' | 'captureNote' | 'document' | 'vendor' | 'license' | 'contract' | 'networkObject' | 'rack';

export type AttachmentCategory =
  | 'asset_photo'
  | 'screenshot'
  | 'manual'
  | 'warranty'
  | 'network_diagram'
  | 'config_export'
  | 'contract'
  | 'other';

export interface Attachment {
  id: string;
  workspaceId: string;
  linkedObjectType: AttachmentLinkedObjectType;
  linkedObjectId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  description: string;
  category: AttachmentCategory;
  storageRef: string;
  blobDataUrl?: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

export type TemplateType =
  | 'workspace_starter'
  | 'service'
  | 'procedure'
  | 'asset_type'
  | 'known_issue'
  | 'markdown_document'
  | 'documentation_pack'
  | 'review_policy';

export interface TemplateServiceContent {
  name: string;
  purpose: string;
  criticality?: Service['criticality'];
  owner?: string;
  dependencies?: string[];
  escalation?: string;
  notes?: string;
}

export interface TemplateProcedureContent {
  title: string;
  category: string;
  purpose: string;
  whenToUse: string;
  requirements: string[];
  steps: string[];
  verification: string;
  escalation: string;
}

export interface TemplateKnownIssueContent {
  title: string;
  symptoms: string;
  impact: string;
  workaround: string;
  permanentFix: string;
  status?: KnownIssue['status'];
}

export interface TemplateNetworkObjectContent {
  name: string;
  networkType: NetworkObjectType;
  description: string;
  status?: NetworkObject['status'];
  vlanId?: number;
  cidr?: string;
  notes?: string;
}

export interface WorkspaceStarterContent {
  starterDescription: string;
  services: TemplateServiceContent[];
  procedures: TemplateProcedureContent[];
  networkObjects: TemplateNetworkObjectContent[];
  reviewDefaults: {
    workspace?: number;
    service?: number;
    procedure?: number;
    network?: number;
  };
  documentationPackSettings: {
    includeAssets: boolean;
    includeServices: boolean;
    includeKnownIssues: boolean;
    includeAttachmentsMetadata: boolean;
    includeNetwork: boolean;
    includeVendorsLicensesContracts: boolean;
    includeMissingInfo: boolean;
    includeReviewLifecycle: boolean;
  };
}

export interface TemplateContent {
  service?: TemplateServiceContent;
  procedure?: TemplateProcedureContent;
  knownIssue?: TemplateKnownIssueContent;
  assetType?: {
    assetType: string;
    defaultFields: string[];
    suggestedRelations: string[];
  };
  documentationPack?: WorkspaceStarterContent['documentationPackSettings'];
  markdownDocument?: {
    body: string;
    supportedScopes: string[];
  };
  reviewPolicy?: WorkspaceStarterContent['reviewDefaults'] & { asset?: number };
  starter?: WorkspaceStarterContent;
}

export interface Template {
  id: string;
  templateType: TemplateType;
  name: string;
  description: string;
  category: string;
  version: string;
  tags: string[];
  content: TemplateContent;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  isBuiltIn: boolean;
  noCustomerData: true;
}

export type GlobalTemplate = Template;
