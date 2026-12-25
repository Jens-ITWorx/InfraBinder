import type { CsvFieldMapping } from './csvImportTypes'
import { containsSecretValue } from './secretPatterns'

export function getImportSourceHeaders(input: string) {
  const parsed = safeParseImportRows(input)
  if ('error' in parsed) return []
  return parsed.value.headers
}

export function parseImportRows(input: string) {
  const trimmed = input.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return parseJsonRows(trimmed)
  return parseCsvRows(input)
}

export function safeParseImportRows(input: string): { value: ReturnType<typeof parseImportRows>; error?: never } | { value?: never; error: string } {
  try {
    return { value: parseImportRows(input) }
  } catch (error) {
    return { error: error instanceof Error ? `Could not parse CSV/JSON input: ${error.message}` : 'Could not parse CSV/JSON input.' }
  }
}

function parseJsonRows(json: string) {
  const parsed = JSON.parse(json) as unknown
  const records = extractJsonRecords(parsed)
  const headerSet = new Set<string>()
  const rows = records.map((record) => {
    const normalized = Object.fromEntries(Object.entries(record).map(([key, valueToNormalize]) => [normalizeHeader(key), jsonCell(valueToNormalize)]))
    Object.keys(normalized).forEach((key) => headerSet.add(key))
    return normalized
  })
  return {
    headers: [...headerSet],
    rowNumbers: rows.map((_, index) => index + 1),
    overflow: rows.map(() => 0),
    rows,
  }
}

function extractJsonRecords(valueToExtract: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(valueToExtract)) return valueToExtract.filter(isPlainRecord)
  if (!isPlainRecord(valueToExtract)) return []
  const knownArrays = ['items', 'data', 'results', 'records', 'containers', 'applications', 'monitors', 'proxy_hosts', 'proxyHosts', 'devices', 'sites', 'locations']
  for (const key of knownArrays) {
    const candidate = valueToExtract[key]
    if (Array.isArray(candidate)) return candidate.filter(isPlainRecord)
  }
  return [valueToExtract]
}

/** Reads comma, semicolon or tab separated text. `rowNumbers` follow the row numbers a spreadsheet shows. */
export function parseCsvRows(csv: string) {
  const text = csv.replace(/^\uFEFF/, '')
  const separatorLine = /^sep=([,;\t])\r?\n/i.exec(text)
  const all = csvRows(separatorLine ? text.slice(separatorLine[0].length) : text, separatorLine?.[1] ?? detectDelimiter(text))
  const filled = all.flatMap((cells, index) => cells.some((cell) => cell.trim()) ? [{ cells, number: index + (separatorLine ? 2 : 1) }] : [])
  const [header, ...body] = filled
  const headers = (header?.cells ?? []).map(normalizeHeader)
  return {
    headers,
    rowNumbers: body.map((row) => row.number),
    overflow: body.map((row) => row.cells.slice(headers.length).filter((cell) => cell.trim()).length),
    rows: body.map((row) => Object.fromEntries(headers.map((headerName, index) => [headerName, cleanCell(row.cells[index] ?? '')]))),
  }
}

/** The CSV export puts an apostrophe before text a spreadsheet would run as a formula; it is not part of the value. */
function cleanCell(cell: string) {
  return cell.replace(/^'(?=[\t\r\n ]*[=+@-])/, '').trim()
}

function detectDelimiter(text: string) {
  const counts = { ',': 0, ';': 0, '\t': 0 }
  let quoted = false
  for (const char of text.trimStart()) {
    if (char === '"') quoted = !quoted
    else if (!quoted && (char === '\n' || char === '\r')) break
    else if (!quoted && char in counts) counts[char as keyof typeof counts] += 1
  }
  return (Object.keys(counts) as (keyof typeof counts)[]).reduce((best, char) => counts[char] > counts[best] ? char : best)
}

function isPlainRecord(valueToCheck: unknown): valueToCheck is Record<string, unknown> {
  return Boolean(valueToCheck) && typeof valueToCheck === 'object' && !Array.isArray(valueToCheck)
}

function jsonCell(valueToConvert: unknown): string {
  if (valueToConvert === null || valueToConvert === undefined) return ''
  if (Array.isArray(valueToConvert)) return valueToConvert.map(jsonCell).filter(Boolean).join('; ')
  if (typeof valueToConvert === 'object') return JSON.stringify(valueToConvert)
  return String(valueToConvert)
}

function csvRows(csv: string, delimiter: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index]
    if (quoted) {
      if (char !== '"') cell += char
      else if (csv[index + 1] === '"') {
        cell += '"'
        index += 1
      } else quoted = false
    } else if (char === '"' && !cell.trim()) {
      quoted = true
      cell = ''
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && csv[index + 1] === '\n') index += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (quoted) throw new Error(`a quote in row ${rows.length + 1} is never closed.`)
  row.push(cell)
  rows.push(row)
  return rows
}

export function overflowWarnings(count: number) {
  return count ? [`${count} ${count === 1 ? 'value has' : 'values have'} no column in the header row and will not be imported.`] : []
}

/** The header counts as well: a "password" column holds passwords even when each cell looks harmless. */
export function rowContainsSecret(row: Record<string, string>) {
  return Object.entries(row).some(([header, value]) => containsSecretValue(value) || containsSecretValue(`${header}: ${value}`))
}

export function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

/**
 * Reads the cells of one row. A field the user mapped comes from that column alone, and one that
 * was set to "do not import" stays empty; every other field is found by its usual column names.
 */
export function fieldReader(row: Record<string, string>, mapping: CsvFieldMapping = {}) {
  const find = (names: string[]) => names.map((name) => row[normalizeHeader(name)] ?? '').find((cell) => cell.trim())?.trim() ?? ''
  const isSkipped = (field: string) => mapping[field] === ''
  const isMapped = (field: string) => isSkipped(field) || (mapping[field] !== undefined && row[normalizeHeader(mapping[field])] !== undefined)
  const read = (field: string, names: string[]) => isMapped(field) ? find([mapping[field]]) : find(names)
  return { find, isMapped, isSkipped, read }
}

export type FieldReader = ReturnType<typeof fieldReader>
