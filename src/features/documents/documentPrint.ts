import type { Document } from '../../types'

/**
 * The document as plain, escaped HTML. It carries no script, style element or style attribute, because
 * the print frame inherits the content security policy of the app, which blocks all of them.
 */
export function printableDocumentHtml(document: Document, workspaceName: string) {
  const details = [`Workspace: ${workspaceName}`, `Document: ${document.title}`, `Status: ${document.status ?? 'generated'}`, `Generated: ${document.generatedAt}`]
  return `<p>${details.map(escapeHtml).join('<br>')}</p><hr>${markdownHtml(document.content)}`
}

function markdownHtml(content: string) {
  const lines = content.split('\n')
  const html: string[] = []
  // Consecutive list or table lines belong to one element.
  const takeWhile = (start: number, prefix: string) => {
    let end = start
    while (end < lines.length && lines[end].trimStart().startsWith(prefix)) end += 1
    return lines.slice(start, end)
  }
  for (let index = 0; index < lines.length;) {
    const line = lines[index]
    const heading = /^(#{1,4}) (.*)$/.exec(line)
    const list = takeWhile(index, '- ')
    const table = takeWhile(index, '|')
    if (list.length) html.push(`<ul>${list.map((item) => `<li>${escapeHtml(item.trimStart().slice(2))}</li>`).join('')}</ul>`)
    else if (table.length) html.push(tableHtml(table))
    else if (heading) html.push(`<h${heading[1].length}>${escapeHtml(heading[2])}</h${heading[1].length}>`)
    else if (line.startsWith('> ')) html.push(`<blockquote>${escapeHtml(line.slice(2))}</blockquote>`)
    else if (line.trim()) html.push(`<p>${escapeHtml(line)}</p>`)
    index += list.length || table.length || 1
  }
  return html.join('')
}

function tableHtml(lines: string[]) {
  const rows = lines
    .filter((line) => !/^\s*\|[\s|:-]+$/.test(line))
    .map((line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => escapeHtml(cell.trim().replaceAll('\\|', '|'))))
  const row = (cells: string[], tag: 'th' | 'td') => `<tr>${cells.map((cell) => `<${tag} align="left">${cell}</${tag}>`).join('')}</tr>`
  return `<table border="1" cellspacing="0" cellpadding="6">${rows.map((cells, index) => row(cells, index ? 'td' : 'th')).join('')}</table>`
}

/**
 * Prints through a hidden frame in this page: a popup opened with `noopener` cannot be written to, and a
 * blob URL is refused by the content security policy. Returns false when the browser offers no print dialog.
 */
export function printSavedDocument(document: Document, workspaceName: string) {
  const page = window.document
  const frameId = 'infrabinder-print-frame'
  page.getElementById(frameId)?.remove()
  const frame = page.createElement('iframe')
  frame.id = frameId
  frame.title = 'Document to print'
  // Not display: none, because Firefox prints such a frame as an empty page.
  Object.assign(frame.style, { position: 'fixed', width: '0', height: '0', border: '0' })
  page.body.append(frame)
  const target = frame.contentWindow
  if (!target || typeof target.print !== 'function') {
    frame.remove()
    return false
  }
  target.document.title = document.title
  target.document.body.style.fontFamily = 'system-ui, sans-serif'
  target.document.body.innerHTML = printableDocumentHtml(document, workspaceName)
  target.focus()
  target.print()
  return true
}

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}
