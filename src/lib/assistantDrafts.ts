import type { CaptureNote, Document, Procedure } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { AssistantTone, AssistantWorkspaceSummary } from './assistantTypes'
import { captureTitle, isActiveCaptureStatus } from './capture'
import { bullets, recordName } from './markdownFormat'
import { normalizeProcedureSteps } from './procedures'
import { buildMissingInformation } from './workspaceMissingInformation'

/** Everything a rule can use: one workspace only, with links to other workspaces already removed. */
export type DraftInput = {
  data: LocalFirstData
  workspaceId: string
  workspaceName: string
  summary: AssistantWorkspaceSummary
  tone: AssistantTone
}
type DraftText = { title: string; lines: string[]; nextAction: string }

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
const openIssues = (data: LocalFirstData) => data.knownIssues.filter((item) => item.status !== 'resolved')
export const openCaptures = (notes: CaptureNote[]) => notes.filter((note) => !note.archivedAt && isActiveCaptureStatus(note.status))

export function healthDraft({ data, workspaceId, workspaceName, summary, tone }: DraftInput): DraftText {
  const { counts, nextActions, score } = summary
  const gaps = buildMissingInformation(data, workspaceId)
  const critical = gaps.filter((gap) => gap.severity === 'critical')
  const issues = openIssues(data)
  const urgent = gaps.filter((gap) => gap.severity !== 'low')
  const title = `Workspace health summary - ${workspaceName}`
  const nextAction = 'Check the numbers against the Review Queue before sharing this text.'
  if (tone === 'customer-facing') {
    const open = new Set(gaps.map((gap) => gap.objectId)).size
    return {
      title,
      nextAction,
      lines: [
        `## Your IT documentation at ${workspaceName}`,
        '',
        `We keep an up-to-date overview of your IT environment. It currently describes ${plural(counts.assets, 'device')} and ${plural(counts.services, 'service')}, with ${plural(counts.procedures, 'work instruction')} for our support team.`,
        '',
        open ? `For ${plural(open, 'item')} we still want to add details. We may contact you for information that only you can give, such as a contact person or a location.` : 'The overview is complete for everything we support today.',
        '',
        issues.length ? `We are aware of ${plural(issues.length, 'recurring problem')} and have a working approach for your colleagues:` : 'There are no recurring problems at the moment.',
        ...issues.map((issue) => `- ${issue.title}`),
      ],
    }
  }
  if (tone === 'executive summary') {
    return {
      title,
      nextAction,
      lines: [
        '## In short',
        '',
        `- Documentation health: ${score}/100.`,
        `- ${plural(urgent.length, 'missing detail')} can delay support or a handover${urgent.length ? `, for example for ${[...new Set(urgent.map((gap) => gap.objectName))].slice(0, 3).join(', ')}` : ''}.`,
        `- ${plural(issues.length, 'open known issue')}${issues.length ? `: ${issues.slice(0, 3).map((issue) => issue.title).join(', ')}` : ''}.`,
        `- First step: ${nextActions[0] ?? 'none needed now'}`,
      ],
    }
  }
  if (tone === 'handover') {
    return {
      title,
      nextAction,
      lines: [
        '## Services and who to call',
        '',
        bullets(data.services.map((item) => `${item.name} (${item.criticality}): ${item.escalation || item.escalationOwner || item.owner || 'no escalation contact documented'}`), 'No services documented.'),
        '',
        '## Known issues and workarounds',
        '',
        bullets(issues.map((item) => `${item.title}: ${item.workaround || 'no workaround documented'}`), 'No open known issues.'),
        '',
        '## Complete before the handover',
        '',
        bullets(urgent.map((gap) => `${gap.objectName}: ${gap.field}`), 'No critical or important gaps.'),
        '',
        '## Notes that are not processed yet',
        '',
        bullets(openCaptures(data.captureNotes).map(captureTitle), 'No open captures.'),
      ],
    }
  }
  return {
    title,
    nextAction,
    lines: [
      '## Summary',
      '',
      `Documentation health: ${score}/100`,
      '',
      `- Assets: ${counts.assets}`,
      `- Services: ${counts.services}`,
      `- Procedures: ${counts.procedures}`,
      `- Missing information: ${counts.missingInfo}`,
      `- Records to review: ${counts.reviewActions}`,
      `- Open captures: ${counts.captures}`,
      '',
      '## Critical gaps',
      '',
      bullets(critical.map((gap) => `${gap.objectName}: ${gap.field}`), 'No critical gaps.'),
      '',
      '## Next actions',
      '',
      bullets(nextActions, 'No immediate action.'),
    ],
  }
}

const fieldAdvice: Array<[RegExp, string]> = [
  [/serial|brand|asset tag/i, 'read it from the label on the device or the purchase invoice'],
  [/network address|gateway|subnet|vlan|\bport\b|patch/i, 'look it up on the switch, firewall or DHCP server'],
  [/site|location|address|rack/i, 'confirm it on site or with the site contact'],
  [/owner|contact|escalation|support level/i, 'ask the workspace owner or the vendor'],
  [/procedure|steps|verification|requirements/i, 'ask the person who last did this work to describe it'],
  [/date|renewal|expiry|contract|vendor|account/i, 'take it from the contract or the last invoice'],
  [/credential/i, 'write down where the credentials are kept, never the credentials themselves'],
]

export function missingFieldsDraft({ data, workspaceId, workspaceName }: DraftInput): DraftText {
  const gaps = buildMissingInformation(data, workspaceId)
  const records = [...new Set(gaps.map((gap) => gap.objectId))].map((id) => gaps.filter((gap) => gap.objectId === id))
  const rank = { critical: 0, important: 1, low: 2 }
  const urgency = (items: typeof gaps) => Math.min(...items.map((item) => rank[item.severity]))
  records.sort((a, b) => urgency(a) - urgency(b) || b.length - a.length)
  return {
    title: `Missing field suggestions - ${workspaceName}`,
    nextAction: 'Open Missing Info and complete the records from top to bottom.',
    lines: [
      '## Missing fields per record',
      '',
      `${plural(gaps.length, 'field')} on ${plural(records.length, 'record')}, most urgent first.`,
      ...records.flatMap((items) => [
        '',
        `### ${items[0].objectType}: ${items[0].objectName}`,
        ...items.map((item) => `- ${item.field} (${item.severity}): ${fieldAdvice.find(([pattern]) => pattern.test(item.field))?.[1] ?? item.suggestedAction}`),
      ]),
    ],
  }
}

export function procedureDraft({ data, workspaceName }: DraftInput): DraftText {
  const advice = data.procedures.map((procedure) => ({ procedure, items: procedureAdvice(data, procedure) })).filter(({ items }) => items.length)
  return {
    title: `Procedure improvement suggestions - ${workspaceName}`,
    nextAction: 'Open Procedures and edit the procedures listed here.',
    lines: [
      '## Suggested improvements',
      ...(advice.length ? advice.flatMap(({ procedure, items }) => ['', `### ${procedure.title}`, bullets(items, '')]) : ['', '- No improvements found by the local checks.']),
    ],
  }
}

function procedureAdvice(data: LocalFirstData, procedure: Procedure) {
  const steps = normalizeProcedureSteps(procedure)
  const runs = data.procedureRuns.filter((run) => run.procedureId === procedure.id)
  const failed = [...new Set(runs.flatMap((run) => run.steps.filter((step) => step.status === 'failed').map((step) => step.text)))]
  const changesSystem = steps.some((step) => step.type === 'command') || /\b(restart|reboot|delete|remove|clear|reset|update|restore)\b/i.test(steps.map((step) => step.text).join(' '))
  return [
    steps.length < 3 && `Split the work into more steps; there ${steps.length === 1 ? 'is' : 'are'} only ${steps.length}.`,
    !procedure.verification?.trim() && 'Add how to check that it worked.',
    !procedure.escalation?.trim() && 'Add who to call when it fails.',
    !procedure.whenToUse?.trim() && 'Describe when to use this procedure.',
    !procedure.requirements?.length && 'List the access or tools needed before starting.',
    changesSystem && !steps.some((step) => step.type === 'rollback' || step.type === 'warning') && 'It changes a system: add a warning or a rollback step.',
    !procedure.relatedServiceIds.length && !procedure.relatedAssetIds.length && 'Link the asset or service it belongs to.',
    ...failed.map((text) => `This step failed in an earlier run, so clarify it: ${text}`),
    !runs.length && 'Run it once in execution mode to test the steps.',
  ].filter((item) => typeof item === 'string')
}

const noteKinds: Array<{ kind: string; pattern: RegExp; action: string }> = [
  { kind: 'Procedure', pattern: /^\s*(?:\d+[.)]|step \d+)\s|\bhow to\b|\bfirst\b[^.]*\bthen\b/gim, action: 'Convert it to a procedure in the Capture Inbox.' },
  { kind: 'Known issue', pattern: /\b(?:hangs?|fails?|failed|failing|error|broken|crash\w*|stuck|slow|not working|does not work|down|disconnect\w*|offline|outage)\b/gi, action: 'Convert it to a known issue in the Capture Inbox.' },
  { kind: 'Vendor or contract', pattern: /\b(?:contract|license|licence|renewal|invoice|vendor|supplier|warranty|subscription)\b/gi, action: 'Add it to the vendor, license or contract record.' },
  { kind: 'Asset details', pattern: /\b(?:serial(?: number)?|asset tag|mac address|firmware|\d{1,3}(?:\.\d{1,3}){3}|(?:[0-9a-f]{2}:){5}[0-9a-f]{2})\b/gi, action: 'Add it to the asset record.' },
  { kind: 'Network', pattern: /\b(?:vlan|subnet|switch port|patch panel|ssid|wifi|wi-fi|firewall|gateway|dhcp|dns)\b/gi, action: 'Add it to the network object.' },
]

/** Records whose name occurs in the text; short names are skipped because they match by accident. */
function mentionedRecords(data: LocalFirstData, text: string) {
  const lower = text.toLowerCase()
  return [...data.assets, ...data.services, ...data.locations, ...data.sites, ...data.networkObjects, ...data.vendors]
    .map(recordName)
    .filter((name) => name.length > 2 && lower.includes(name.toLowerCase()))
}

export function classificationDraft({ data, workspaceName }: DraftInput): DraftText {
  const notes = openCaptures(data.captureNotes)
  return {
    title: `Note classification - ${workspaceName}`,
    nextAction: 'Open the Capture Inbox and process each note.',
    lines: [
      '## Open notes',
      ...(notes.length ? notes.flatMap((note) => {
        const text = [note.title, note.rawText].filter(Boolean).join('\n')
        const match = noteKinds.map((item) => ({ ...item, words: [...new Set((text.match(item.pattern) ?? []).map((word) => word.trim().toLowerCase()))] })).find((item) => item.words.length)
        const names = [...new Set(mentionedRecords(data, text))]
        return [
          '',
          `### ${captureTitle(note)}`,
          `- Suggested type: ${match?.kind ?? 'General note'}`,
          `- Because: ${match ? `it contains ${match.words.slice(0, 3).map((word) => `"${word}"`).join(', ')}` : 'no known pattern was found'}`,
          `- Mentions: ${names.join(', ') || 'no documented record'}`,
          `- Next: ${match?.action ?? 'Read it and link it to a record, or dismiss it.'}`,
        ]
      }) : ['', '- There are no open notes.']),
    ],
  }
}

export function knownIssueDraft({ data }: DraftInput, note?: CaptureNote): DraftText {
  if (!note) return { title: 'Known issue draft', lines: ['## Suggested known issue', '', 'There is no open capture note to start from.'], nextAction: 'Add a note in the Capture Inbox first.' }
  const names = [...new Set(mentionedRecords(data, note.rawText))]
  const isFix = (line: string) => /\b(?:resolv|fix|solv|clear|restart|reboot|workaround|help|replac)\w*/i.test(line)
  const parts = note.rawText.split(/(?<=[.!?])\s+|\n+/).flatMap((line) => {
    const comma = line.indexOf(', ')
    // "It hangs, restarting helps": the part after the comma is the workaround.
    return comma > 0 && !isFix(line.slice(0, comma)) && isFix(line.slice(comma)) ? [line.slice(0, comma), line.slice(comma + 2)] : [line]
  }).map((line) => line.trim()).filter(Boolean)
  return {
    title: `Known issue draft - ${captureTitle(note)}`,
    nextAction: 'Review the draft, then create or update a known issue manually.',
    lines: [
      '## Suggested known issue',
      '',
      `Title: ${captureTitle(note)}`,
      `Affected records: ${names.join(', ') || 'none recognised; link them by hand'}`,
      '',
      'Symptoms:',
      bullets(parts.filter((line) => !isFix(line)), 'Describe what people notice.'),
      '',
      'Workaround:',
      bullets(parts.filter(isFix), 'Not mentioned in the note.'),
      '',
      'Impact:',
      '- Confirm business impact with support or the customer contact.',
      '',
      'Suggested action:',
      '- Link the affected asset/service and document workaround, permanent fix and related procedures.',
    ],
  }
}

const internalSection = /missing information|review|support notes|network|attachments|evidence|credential|related/i
const internalLine = /^(?:generated at|data source|included|excluded|detail level|scope|document type)\s*:|\b(?:ip|mac)(?: address)?\b|\d{1,3}(?:\.\d{1,3}){3}|not documented|review (?:status|note|due)|last reviewed|next review|updated at|asset tag|quality|documentation debt|\|\s*missing\s*\|/i
const plainWords = { 'known issue': 'known problem', workaround: 'temporary solution', procedure: 'work instruction', asset: 'device', escalation: 'who to contact' }

const plain = (text: string) => Object.entries(plainWords).reduce((result, [word, replacement]) =>
  result.replace(new RegExp(`\\b${word}(s?)\\b`, 'gi'), (match, many: string) => `${/^[A-Z]/.test(match) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement}${many}`), text)

/** The first thing a section says: its opening sentence, its first item or its first fields. */
function gist(section: string) {
  const lines = section.split('\n').slice(1).filter((line) => line.trim() && !internalLine.test(line) && !/^(?:#|\|[\s|:-]+$|\|\s*Field\s*\|)/.test(line))
  const rows = lines.filter((line) => line.startsWith('|')).map((line) => line.split('|').map((cell) => cell.trim()).filter(Boolean).join(': '))
  const items = lines.filter((line) => line.startsWith('- '))
  const text = lines.find((line) => !/^[-|> ]/.test(line))
  if (text) return text.split(/(?<=[.!?])\s/)[0]
  if (rows.length) return rows.slice(0, 3).join(', ')
  return items.length ? `${items[0].slice(2).split(/(?<=[.!?])\s/)[0]}${items.length > 1 ? ` (and ${items.length - 1} more)` : ''}` : ''
}

export function rewriteDraft({ data, workspaceName, tone }: DraftInput, documentId?: string): DraftText {
  const document = data.documents.find((item) => item.id === documentId) ?? data.documents[0]
  if (!document) return { title: `Document rewrite - ${workspaceName}`, lines: ['## No saved document', '', 'Save a document first in the Document Generator, then choose it here.'], nextAction: 'Open the Document Generator and save a document.' }
  return {
    title: `${document.title} - ${tone}`,
    lines: rewrite(document, tone),
    nextAction: 'Read the text once more: sentences are selected and replaced by fixed rules, not written by a person.',
  }
}

/** Splits on "## " headings; the first part holds the title and the document details. */
function rewrite(document: Document, tone: AssistantTone) {
  const [intro, ...sections] = document.content.split(/\n(?=## )/)
  const heading = (section: string) => section.split('\n')[0].replace(/^#+ /, '')
  const undocumented = document.content.split('\n').filter((line) => /not documented|not linked|none linked/i.test(line)).map((line) => line.replace(/^[-|\s]+|[|\s]+$/g, '').replaceAll('|', '-'))
  if (tone === 'executive summary') {
    return [
      `## ${heading(intro)}: in short`,
      '',
      ...sections.filter((section) => !internalSection.test(heading(section)) && gist(section)).slice(0, 5).map((section) => `- ${heading(section)}: ${gist(section)}`),
      `- Not documented yet: ${plural(undocumented.length, 'detail')}`,
    ]
  }
  if (tone === 'handover') {
    return [document.content.trim(), '', '## Confirm at handover', '', bullets(undocumented, 'Nothing is marked as not documented.')]
  }
  if (tone === 'internal') {
    return ['## Internal version', '', `Status: ${document.status ?? 'generated'}, generated ${document.generatedAt.slice(0, 10)}`, '', document.content.trim(), '', '## Before you rely on this', '', `- ${plural(undocumented.length, 'detail')} not documented`, '- Regenerate the document when the source records changed after the date above.']
  }
  const readable = (section: string) => section.split('\n').filter((line) => !internalLine.test(line)).map(plain).join('\n').trim()
  return [
    ...[intro.split('\n')[0], ...sections.filter((section) => !internalSection.test(heading(section)))]
      .map(readable)
      // A heading without anything under it says nothing to the reader.
      .filter((section, index) => index === 0 || section.split('\n').some((line) => line && !line.startsWith('#') && !/^\|(?:[\s|:-]+|\s*Field\s*\|.*)$/.test(line)))
      .flatMap((section) => [section, '']),
    'Questions about this document? Your support contact is happy to help.',
  ]
}
