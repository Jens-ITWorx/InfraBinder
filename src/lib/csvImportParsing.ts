import type { CsvFieldMapping } from './csvImportTypes'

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
    rows,
  }
}

function extractJsonRecords(valueToExtract: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(valueToExtract)) return valueToExtract.filter(isPlainRecord)
  if (!isPlainRecord(valueToExtract)) return []
  const knownArrays = ['items', 'data', 'results', 'records', 'containers', 'applications', 'monitors', 'proxy_hosts', 'proxyHosts', 'devices', 'sites']
  for (const key of knownArrays) {
    const candidate = valueToExtract[key]
    if (Array.isArray(candidate)) return candidate.filter(isPlainRecord)
  }
  return [valueToExtract]
}

function parseCsvRows(csv: string) {
  const rows = csvRows(csv).filter((row) => row.some((cell) => cell.trim()))
  const [header = [], ...body] = rows
  const headers = header.map(normalizeHeader)
  return {
    headers,
    rows: body.map((row) => Object.fromEntries(headers.map((headerName, index) => [headerName, row[index]?.trim() ?? '']))),
  }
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

function csvRows(csv: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index]
    const next = csv[index + 1]
    if (char === '"' && quoted && next === '"') {
      cell += '"'
      index += 1
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') index += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  row.push(cell)
  rows.push(row)
  return rows
}

export function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

export function applyFieldMapping(row: Record<string, string>, mapping?: CsvFieldMapping) {
  if (!mapping || !Object.keys(mapping).length) return row
  const next = { ...row }
  Object.entries(mapping).forEach(([targetField, sourceHeader]) => {
    const sourceKey = normalizeHeader(sourceHeader)
    const targetKey = normalizeHeader(targetField)
    if (!targetKey || !sourceKey) return
    const valueToMap = row[sourceKey]
    if (valueToMap !== undefined && valueToMap.trim()) next[targetKey] = valueToMap
  })
  return next
}
