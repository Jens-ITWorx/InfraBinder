import { describe, expect, it } from 'vitest'
import { buildAssistantDraft, redactAssistantText, type AssistantTask } from './assistant'
import { assistantTones } from './assistantTypes'
import { createSavedDocument } from './documents'
import { startProcedureRun, updateProcedureRunStep } from './procedureRuns'
import { createSeedData } from './repositorySeed'
import { buildDocumentMarkdown } from './workspaceMarkdown'
import { buildMissingInformation } from './workspaceMissingInformation'
import type { DocumentOptions } from './workspaceTypes'

const at = '2026-07-01T08:00:00.000Z'
const seed = createSeedData()
const capture = (id: string, rawText: string) => ({ ...seed.captureNotes[0], id, workspaceId: 'ws-acme', status: 'inbox' as const, archivedAt: undefined, title: id, rawText, linkedObjectIds: [] })
const fiche: DocumentOptions = {
  workspaceId: 'ws-acme', scope: 'asset', scopeId: 'ast-acme-lpmag02', documentType: 'asset fiche', detailLevel: 'standard',
  includeRelations: true, includeKnownIssues: true, includeProcedures: true, includeMissingInfo: true, includeSupportNotes: true, includeNetworkSummary: true,
}
const saved = createSavedDocument(seed, fiche, buildDocumentMarkdown(seed, fiche), at)
const data = {
  ...saved.data,
  captureNotes: [
    capture('Broken queue', 'LP-MAG-02 hangs after a power loss and prints nothing'),
    capture('Scanner facts', 'Serial number SN-4411-X, IP 192.168.40.77 on the scanner'),
    capture('How to restart', '1. Stop the spooler\n2. Clear the folder\n3. Start the spooler'),
    capture('Wifi login', 'Guest wifi password: Blue$ky99 is on the wall'),
  ],
}
const draft = (task: AssistantTask, change = {}) => buildAssistantDraft(data, 'ws-acme', { task, ...change }, at).markdown
const body = (markdown: string) => markdown.replace(/^[\s\S]*?\n## /, '## ')

describe('assistant drafts', () => {
  it('gives every task its own content', () => {
    const tasks: AssistantTask[] = ['workspace_health_summary', 'capture_to_known_issue', 'missing_field_suggestions', 'procedure_improvement', 'import_note_classification', 'document_tone_rewrite']
    expect(new Set(tasks.map((task) => body(draft(task)))).size).toBe(tasks.length)
  })

  it('splits a note into what happens and what helps', () => {
    const notes = [capture('Queue', 'LP-MAG-02 hangs after power loss, clearing the spooler queue resolves it. Seen twice.')]
    const markdown = buildAssistantDraft({ ...data, captureNotes: notes }, 'ws-acme', { task: 'capture_to_known_issue' }, at).markdown
    expect(markdown).toContain('Symptoms:\n- LP-MAG-02 hangs after power loss\n- Seen twice.')
    expect(markdown).toContain('Workaround:\n- clearing the spooler queue resolves it.')
  })

  it('names the missing fields per record', () => {
    const markdown = draft('missing_field_suggestions')
    for (const gap of buildMissingInformation(data, 'ws-acme').filter((item) => item.severity !== 'low')) {
      const record = markdown.split('\n### ').find((part) => part.startsWith(`${gap.objectType}: ${gap.objectName}\n`))
      expect(record, gap.objectName).toContain(gap.field)
    }
  })

  it('writes each tone of the health summary for its own reader', () => {
    const tones = assistantTones.map((tone) => draft('workspace_health_summary', { tone }))
    expect(new Set(tones.map(body)).size).toBe(assistantTones.length)
    const customer = draft('workspace_health_summary', { tone: 'customer-facing' })
    expect(customer).not.toMatch(/Provider: none|critical|\/100|gaps?\b/i)
    expect(customer).toContain('ACME Logistics')
    expect(draft('workspace_health_summary', { tone: 'handover' })).toContain('Queue hangs after power loss: Clear the print spooler')
  })

  it('rewrites a saved document for the chosen reader', () => {
    const rewrite = (tone: string) => draft('document_tone_rewrite', { tone, documentId: saved.document.id })
    const customer = rewrite('customer-facing')
    expect(customer).toContain('LP-MAG-02')
    expect(customer).not.toMatch(/Missing information|192\.168\.40\.22|Data source:|Review status/i)
    expect(rewrite('internal')).toContain('192.168.40.22')
    expect(rewrite('handover')).toContain('## Confirm at handover')
    expect(customer).toContain('## Known problems')
    expect(rewrite('executive summary').length).toBeLessThan(customer.length)
    expect(rewrite('executive summary')).toContain('Known Issues: Queue hangs after power loss')
    expect(buildAssistantDraft({ ...data, documents: [] }, 'ws-acme', { task: 'document_tone_rewrite' }, at).markdown).toContain('Save a document first')
  })

  it('gives advice that fits the field', () => {
    const line = draft('missing_field_suggestions').split('\n').find((item) => item.startsWith('- Support procedure'))
    expect(line).toContain('ask the person who last did this work')
  })

  it('bases procedure advice on the procedure and its runs', () => {
    const procedure = data.procedures.find((item) => item.workspaceId === 'ws-acme')!
    const run = startProcedureRun(data, procedure.id, at)
    const failed = updateProcedureRunStep(run, run.steps[0].stepId, { status: 'failed' }, at)
    const markdown = buildAssistantDraft({
      ...data,
      procedures: data.procedures.map((item) => item.id === procedure.id ? { ...item, verification: '', escalation: '' } : item),
      procedureRuns: [{ ...failed, status: 'completed' }],
    }, 'ws-acme', { task: 'procedure_improvement' }, at).markdown
    const section = markdown.split('\n### ').find((part) => part.startsWith(`${procedure.title}\n`))
    expect(section).toMatch(/how to check that it worked/i)
    expect(section).toMatch(/who to call/i)
    expect(section).toContain(run.steps[0].text)
  })

  it('classifies open notes and says why', () => {
    const markdown = draft('import_note_classification')
    const note = (title: string) => markdown.split('\n### ').find((part) => part.startsWith(`${title}\n`)) ?? ''
    expect(note('Broken queue')).toContain('Known issue')
    expect(note('Broken queue')).toContain('LP-MAG-02')
    expect(note('Broken queue')).toContain('"hangs"')
    expect(note('Scanner facts')).toContain('Asset details')
    expect(note('How to restart')).toContain('Procedure')
  })

  it('redacts secret values in every task and leaves text about secrets alone', () => {
    const tasks: AssistantTask[] = ['capture_to_known_issue', 'import_note_classification', 'missing_field_suggestions', 'workspace_health_summary']
    for (const task of tasks) {
      const result = buildAssistantDraft(data, 'ws-acme', { task, includeCaptureId: 'Wifi login', tone: 'handover' }, at)
      expect(JSON.stringify(result), task).not.toContain('Blue$ky99')
    }
    expect(buildAssistantDraft(data, 'ws-acme', { task: 'capture_to_known_issue', includeCaptureId: 'Wifi login' }, at).redactions).toEqual(['password'])
    expect(redactAssistantText('The password is stored in the vault')).toEqual({ text: 'The password is stored in the vault', redactions: [] })
  })
})
