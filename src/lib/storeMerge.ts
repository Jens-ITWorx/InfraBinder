import type { EntityCollection, LocalFirstData } from '../types/dataContracts'
import { collections } from './repositoryTypes'

type StoredRecord = { id: string }

/**
 * Three-way merge of two copies that started from the same `base`. It is what
 * lets a second tab, a slow attachment save or a refreshed server dataset
 * finish without undoing newer work. Edits win over deletes, and for one field
 * changed on both sides `mine` wins.
 */
export function mergeLocalChanges(base: LocalFirstData, mine: LocalFirstData, theirs: LocalFirstData): LocalFirstData {
  if (mine === base || mine === theirs) return theirs
  if (theirs === base) return mine
  const next = { ...theirs } as unknown as Record<EntityCollection, StoredRecord[]>
  for (const collection of collections) {
    next[collection] = mergeCollection(
      (base[collection] ?? []) as StoredRecord[],
      (mine[collection] ?? []) as StoredRecord[],
      (theirs[collection] ?? []) as StoredRecord[],
    )
  }
  return next as unknown as LocalFirstData
}

/** Records added, edited or removed between two copies; audit history does not count as an edit. */
export function countChangedRecords(before: Partial<LocalFirstData>, after: Partial<LocalFirstData>) {
  let changed = 0
  for (const collection of collections) {
    if (collection === 'auditEvents') continue
    const old = indexRecords((before[collection] ?? []) as StoredRecord[])
    const current = indexRecords((after[collection] ?? []) as StoredRecord[])
    for (const [key, record] of current) if (!sameValue(old.get(key), record)) changed += 1
    for (const key of old.keys()) if (!current.has(key)) changed += 1
  }
  return changed
}

function mergeCollection(base: StoredRecord[], mine: StoredRecord[], theirs: StoredRecord[]) {
  if (mine === base || mine === theirs) return theirs
  if (theirs === base) return mine
  const before = indexRecords(base)
  const local = indexRecords(mine)
  const other = indexRecords(theirs)
  const merged: StoredRecord[] = []
  for (const [key, record] of other) {
    if (!before.has(key) && !local.has(key)) merged.push(record)
  }
  for (const [key, record] of local) {
    const original = before.get(key)
    const foreign = other.get(key)
    if (foreign) merged.push(mergeRecord(original, record, foreign))
    else if (!original || !sameValue(original, record)) merged.push(record)
  }
  for (const [key, record] of other) {
    const original = before.get(key)
    if (original && !local.has(key) && !sameValue(original, record)) merged.push(record)
  }
  return merged
}

/** The same for one record, field by field. */
export function mergeRecord<T extends StoredRecord>(base: T | undefined, mine: T, theirs: T): T {
  if (mine === theirs || sameValue(mine, theirs)) return theirs
  if (!base) return mine
  if (sameValue(base, mine)) return theirs
  if (sameValue(base, theirs)) return mine
  const before = base as unknown as Record<string, unknown>
  const local = mine as unknown as Record<string, unknown>
  const result = { ...theirs } as unknown as Record<string, unknown>
  for (const key of new Set([...Object.keys(before), ...Object.keys(local)])) {
    if (sameValue(before[key], local[key])) continue
    if (!(key in local)) delete result[key]
    else result[key] = isIdList(before[key], local[key], result[key])
      ? mergeIds(before[key] as string[], local[key] as string[], result[key] as string[])
      : local[key]
  }
  return result as unknown as T
}

function mergeIds(base: string[], mine: string[], theirs: string[]) {
  const removed = new Set(base.filter((id) => !mine.includes(id)))
  return [...new Set([...theirs.filter((id) => !removed.has(id)), ...mine.filter((id) => !base.includes(id))])]
}

function isIdList(...values: unknown[]) {
  return values.every((value) => Array.isArray(value) && value.every((item) => typeof item === 'string'))
}

/** Older imports could write several records with one id; keep them apart. */
function indexRecords(records: StoredRecord[]) {
  const index = new Map<string, StoredRecord>()
  const seen = new Map<string, number>()
  for (const record of records) {
    const count = seen.get(record.id) ?? 0
    seen.set(record.id, count + 1)
    index.set(count ? `${record.id}#${count}` : record.id, record)
  }
  return index
}

function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (typeof left !== 'object' || typeof right !== 'object' || !left || !right) return false
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length
      && left.every((item, index) => sameValue(item, right[index]))
  }
  const a = left as Record<string, unknown>
  const b = right as Record<string, unknown>
  // An absent field and an undefined one are the same after a JSON round trip.
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => sameValue(a[key], b[key]))
}
