import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { transientSetter } from './transientText'

describe('transientSetter', () => {
  let shown = ''
  const show = () => transientSetter((text) => { shown = text })
  beforeEach(() => {
    shown = ''
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('removes a message after its time', () => {
    show()('Backup downloaded', 2000)
    vi.advanceTimersByTime(1999)
    expect(shown).toBe('Backup downloaded')
    vi.advanceTimersByTime(1)
    expect(shown).toBe('')
  })

  it('gives a new message its full time, also when the one before it is about to go', () => {
    const showText = show()
    showText('Backup downloaded', 2000)
    vi.advanceTimersByTime(1900)
    showText('Tag saved locally', 2000)
    vi.advanceTimersByTime(1999)
    expect(shown).toBe('Tag saved locally')
    vi.advanceTimersByTime(1)
    expect(shown).toBe('')
  })

  it('keeps a message that has to stay, also after an earlier message with a time', () => {
    const showText = show()
    showText('Backup downloaded', 2000)
    showText('Restoring sample data...', 'stay')
    vi.advanceTimersByTime(60_000)
    expect(shown).toBe('Restoring sample data...')
  })
})
