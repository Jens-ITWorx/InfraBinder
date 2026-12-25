import { describe, expect, it } from 'vitest'
import type { Document } from '../../types'
import { printableDocumentHtml } from './documentPrint'

const document: Document = {
  id: 'doc-1', workspaceId: 'ws', title: 'Fiche <b>', status: 'approved', documentType: 'asset fiche', scopeType: 'asset', generatedAt: '2026-07-01T08:00:00.000Z',
  sourceVersion: 'test', relatedObjectIds: [], createdAt: '2026-07-01T08:00:00.000Z',
  content: '# Title\n\n## Part & more\n- One\n- <img src=x onerror=alert(1)>\n\n| Field | Value |\n| --- | --- |\n| Model | ZD\\|420 |\n\n> Quote\nPlain "text"',
}

describe('printable document', () => {
  const html = printableDocumentHtml(document, 'ACME <script>alert(1)</script>')

  it('escapes everything that came from a record', () => {
    expect(html).not.toMatch(/<(img|script|b)\b/)
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).toContain('ACME &lt;script&gt;')
  })

  it('needs nothing that the content security policy of the app blocks', () => {
    expect(html).not.toMatch(/<style|<link|<[^>]+\s(style|on\w+)=/)
  })

  it('keeps headings, lists and tables as real elements', () => {
    expect(html).toContain('<h1>Title</h1>')
    expect(html).toContain('<h2>Part &amp; more</h2>')
    expect(html).toContain('<ul><li>One</li>')
    expect(html).toContain('<th align="left">Field</th>')
    expect(html).toContain('<td align="left">ZD|420</td>')
    expect(html).not.toContain('---')
    expect(html).toContain('<blockquote>Quote</blockquote>')
    expect(html).toContain('Status: approved')
  })
})
