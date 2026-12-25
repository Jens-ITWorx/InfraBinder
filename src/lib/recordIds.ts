let last = 0

/** `Date.now()` repeats within a millisecond, and `crypto.randomUUID` is missing on plain http. */
export function newRecordId(prefix: string, owner: string) {
  last = Math.max(Date.now(), last + 1)
  return `${prefix}-${owner}-${last}${Math.random().toString(36).slice(2, 6)}`
}
