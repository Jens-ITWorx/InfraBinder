import { describe, expect, it } from 'vitest'
import { previewRows } from './csvPreview'

describe('CSV preview rows', () => {
  it('puts problems ahead of the rows that are fine and says how many are hidden', () => {
    const rows = Array.from({ length: 20 }, (_, index) => ({ rowNumber: index + 2, status: index === 18 ? 'error' : index === 19 ? 'skipped' : 'importable', warnings: index === 17 ? ['unknown site'] : [] }))
    const { shown, note } = previewRows(rows)

    expect(shown.slice(0, 4).map((row) => row.rowNumber)).toEqual([20, 21, 19, 2])
    expect(note).toBe('Showing 8 of 20 rows, rows that need attention first.')
    expect(previewRows(rows.slice(0, 3)).note).toBe('')
  })
})
