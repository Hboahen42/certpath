import { describe, expect, it } from '@jest/globals'
import { CONFLICT_HIGHLIGHTS_KEY, readConflictHighlights, writeConflictHighlights } from '../../../src/features/schedule/calendarPreferences'

const memoryStorage = () => {
  const values = new Map()
  return {
    getItem: key => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const throwingStorage = {
  getItem: () => { throw new Error('blocked') },
  setItem: () => { throw new Error('blocked') },
  removeItem: () => { throw new Error('blocked') },
}

describe('conflict highlight preference', () => {
  it('is shown by default and remembers being turned off and on again', () => {
    const storage = memoryStorage()
    expect(readConflictHighlights(storage)).toBe(true)
    writeConflictHighlights(storage, false)
    expect(storage.getItem(CONFLICT_HIGHLIGHTS_KEY)).toBe('off')
    expect(readConflictHighlights(storage)).toBe(false)
    writeConflictHighlights(storage, true)
    expect(storage.getItem(CONFLICT_HIGHLIGHTS_KEY)).toBeNull()
    expect(readConflictHighlights(storage)).toBe(true)
  })

  it('edge case: an unexpected stored value means shown', () => {
    const storage = memoryStorage()
    storage.setItem(CONFLICT_HIGHLIGHTS_KEY, 'maybe')
    expect(readConflictHighlights(storage)).toBe(true)
  })

  it('falls back to shown when storage is missing or throws', () => {
    expect(readConflictHighlights(null)).toBe(true)
    expect(readConflictHighlights(throwingStorage)).toBe(true)
    expect(() => writeConflictHighlights(throwingStorage, false)).not.toThrow()
    expect(() => writeConflictHighlights(undefined, false)).not.toThrow()
  })
})
