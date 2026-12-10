function spreadsheetSafeText(value: unknown): string {
  const text = value === undefined || value === null ? '' : String(value)
  const meaningful = text.replace(/^[\t\r\n ]+/, '')
  const isNegativeNumber = /^-\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(meaningful)
  return /^[=+@-]/.test(meaningful) && !isNegativeNumber ? `'${text}` : text
}

export function escapeCsvCell(value: unknown, quoteAll = false): string {
  const text = spreadsheetSafeText(value)
  return quoteAll || /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}
