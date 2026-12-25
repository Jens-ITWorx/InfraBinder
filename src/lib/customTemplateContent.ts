import type { TemplateContent, TemplateType, WorkspaceStarterContent } from '../types'

type PackSettings = WorkspaceStarterContent['documentationPackSettings']
type ReviewPolicy = NonNullable<TemplateContent['reviewPolicy']>

const packSections: Record<string, keyof PackSettings> = {
  assets: 'includeAssets',
  services: 'includeServices',
  'known issues': 'includeKnownIssues',
  attachments: 'includeAttachmentsMetadata',
  network: 'includeNetwork',
  vendors: 'includeVendorsLicensesContracts',
  'missing info': 'includeMissingInfo',
  'review data': 'includeReviewLifecycle',
}
export const reviewPolicyTypes = ['workspace', 'asset', 'service', 'procedure', 'network'] as const satisfies Array<keyof ReviewPolicy>
const defaultReviewIntervals: ReviewPolicy = { workspace: 90, service: 60, procedure: 90, network: 60 }

/** What the free text of a custom template means for each type, shown next to the text field. */
export const templateBodyHints: Record<TemplateType, { label: string; placeholder: string }> = {
  workspace_starter: { label: 'Starter contents, one per line', placeholder: 'Service: Backups - nightly copies\nProcedure: Restore test\nNetwork: Office LAN\nOther lines become the description' },
  service: { label: 'Purpose', placeholder: 'What this service is for' },
  procedure: { label: 'Steps, one per line', placeholder: 'Open the console\nCheck the latest run' },
  asset_type: { label: 'Fields to document, one per line', placeholder: 'Serial number\nWarranty end date\nAssigned user' },
  known_issue: { label: 'Symptoms', placeholder: 'What people notice' },
  markdown_document: { label: 'Markdown body', placeholder: '# {{asset.name}}\nWorkspace: {{workspace.name}}' },
  documentation_pack: { label: 'Sections to include, one per line (empty: all)', placeholder: Object.keys(packSections).join('\n') },
  review_policy: { label: 'Days between reviews per record type', placeholder: reviewPolicyTypes.map((type) => `${type}: ${defaultReviewIntervals[type] ?? 120}`).join('\n') },
}

/** Turns the typed text into content that applying the template really uses; throws when it cannot be read. */
export function customTemplateContent(templateType: TemplateType, name: string, category: string, body: string): TemplateContent {
  const text = body.trim()
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  switch (templateType) {
    case 'service':
      return { service: { name, purpose: text || `Document ${name}.`, criticality: 'medium', owner: 'Service owner to assign', dependencies: [], notes: text } }
    case 'known_issue':
      return { knownIssue: { title: name, symptoms: text || 'Document symptoms after applying.', impact: 'Impact to document.', workaround: 'Workaround to document.', permanentFix: 'Permanent fix to document.', status: 'investigating' } }
    case 'procedure':
      return {
        procedure: {
          title: name,
          category: category || 'Custom Procedure',
          purpose: text || `Document ${name}.`,
          whenToUse: 'Use when this workflow is needed.',
          requirements: ['Scope confirmed'],
          steps: lines.length ? lines : ['Document step one', 'Document verification'],
          verification: 'Confirm the desired outcome and update notes.',
          escalation: 'Escalate to the responsible owner if the procedure fails.',
        },
      }
    case 'markdown_document':
      return { markdownDocument: { body: text || '# {{workspace.name}} - {{generatedAt}}\n\nDocument the selected object here.', supportedScopes: ['asset', 'service', 'procedure', 'location', 'vendor'] } }
    case 'asset_type':
      return { assetType: { assetType: name, defaultFields: lines, suggestedRelations: [] } }
    case 'documentation_pack':
      return { documentationPack: parsePackSections(lines) }
    case 'review_policy':
      return { reviewPolicy: parseReviewPolicy(lines) }
    case 'workspace_starter':
      return { starter: parseStarter(name, lines) }
  }
}

function parsePackSections(lines: string[]): PackSettings {
  const chosen = lines.map((line) => {
    const section = packSections[line.toLowerCase()]
    if (!section) throw new Error(`"${line}" is not a pack section. Use: ${Object.keys(packSections).join(', ')}.`)
    return section
  })
  return Object.fromEntries(Object.values(packSections).map((key) => [key, !chosen.length || chosen.includes(key)])) as PackSettings
}

function parseReviewPolicy(lines: string[]): ReviewPolicy {
  const entries = lines.map((line) => {
    const [, type, days] = /^(\w+)\s*:\s*(\d{1,4})(?:\s*days?)?$/i.exec(line) ?? []
    const known = reviewPolicyTypes.find((item) => item === type?.toLowerCase())
    return known && Number(days) > 0 ? [known, Number(days)] as const : undefined
  })
  if (!entries.length || entries.includes(undefined)) throw new Error(`Write one record type per line, such as "service: 60". Record types: ${reviewPolicyTypes.join(', ')}.`)
  return Object.fromEntries(entries as Array<readonly [string, number]>)
}

function parseStarter(name: string, lines: string[]): WorkspaceStarterContent {
  const items = lines.map((line) => {
    const [, kind, value] = /^(service|procedure|network)\s*:\s*(.+)$/i.exec(line) ?? []
    const [title, ...details] = (value ?? '').split(' - ')
    return { kind: kind?.toLowerCase(), title: title.trim(), details: details.join(' - ').trim(), line }
  })
  const of = (kind: string) => items.filter((item) => item.kind === kind)
  return {
    starterDescription: items.filter((item) => !item.kind).map((item) => item.line).join(' ') || `Workspace based on ${name}.`,
    services: of('service').map((item) => ({ name: item.title, purpose: item.details })),
    procedures: of('procedure').map((item) => ({ title: item.title, category: 'Custom Procedure', purpose: item.details, whenToUse: '', requirements: [], steps: [], verification: '', escalation: '' })),
    networkObjects: of('network').map((item) => ({ name: item.title, networkType: 'other', description: item.details })),
    reviewDefaults: defaultReviewIntervals,
    documentationPackSettings: parsePackSections([]),
  }
}
