import type { Document } from '../../types'

export function printableDocumentHtml(document: Document, workspaceName: string) {
  const markdownHtml = document.content
    .split('\n')
    .map((line) => {
      if (line.startsWith('# ')) return `<h1>${escapeHtml(line.slice(2))}</h1>`
      if (line.startsWith('## ')) return `<h2>${escapeHtml(line.slice(3))}</h2>`
      if (line.startsWith('- ')) return `<li>${escapeHtml(line.slice(2))}</li>`
      if (line.startsWith('|')) return `<pre>${escapeHtml(line)}</pre>`
      if (!line.trim()) return '<br>'
      return `<p>${escapeHtml(line)}</p>`
    })
    .join('\n')
  return [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(document.title)}</title>`,
    '<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:32px;line-height:1.55;color:#0f172a}main{max-width:820px;margin:auto}.meta{border:1px solid #cbd5e1;background:#f8fafc;padding:12px;margin-bottom:24px;font-size:13px}h1{border-bottom:1px solid #cbd5e1;padding-bottom:12px}pre{white-space:pre-wrap;border-bottom:1px solid #e2e8f0;padding:4px 0}@media print{button{display:none}body{margin:18mm}}</style>',
    '</head><body><main>',
    '<button onclick="window.print()">Print / Save as PDF</button>',
    `<div class="meta">Workspace: ${escapeHtml(workspaceName)}<br>Document: ${escapeHtml(document.title)}<br>Status: ${escapeHtml(document.status ?? 'generated')}<br>Generated: ${escapeHtml(document.generatedAt)}</div>`,
    markdownHtml,
    '</main></body></html>',
  ].join('\n')
}

function escapeHtml(value: unknown) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}
