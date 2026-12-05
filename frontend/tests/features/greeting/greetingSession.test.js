import { describe, expect, it } from '@jest/globals'
import { CONTEXT_LINES, POOL_LINES } from '../../../src/features/greeting/greetingLines'
import { findGreetingLine } from '../../../src/features/greeting/pickGreeting'
import {
  LAST_ID_KEY,
  PINNED_KEY,
  SEEN_KEY,
  clearPinnedGreeting,
  markFirstLogin,
  rememberPinnedLine,
  resolvePinnedLine,
  seedFromId,
} from '../../../src/features/greeting/greetingSession'

// Minimal Web Storage stand-in.
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
    data,
  }
}

// Storage that throws on every call, like Safari private mode or blocked site data.
const brokenStorage = {
  getItem: () => { throw new Error('blocked') },
  setItem: () => { throw new Error('blocked') },
  removeItem: () => { throw new Error('blocked') },
}

const CS445 = {
  id: 1,
  courseCode: 'CS445',
  meetings: [{ id: '1-m1', days: '135', startTime: '09:00', endTime: '10:00', startDate: null, endDate: null }],
}
// Wednesday, Nov 18 2026, noon: no time-of-day or weekday context applies.
const noon = new Date(2026, 10, 18, 12, 0)
const returning = () => memoryStorage({ [SEEN_KEY]: '1' })

describe('findGreetingLine', () => {
  it('finds pool and context lines by id', () => {
    expect(findGreetingLine('pool-back')).toBe(POOL_LINES.find(line => line.id === 'pool-back'))
    expect(findGreetingLine('soon-1')).toBe(CONTEXT_LINES.classSoon[0])
  })

  it('returns null for unknown or missing ids', () => {
    expect(findGreetingLine('retired-line')).toBeNull()
    expect(findGreetingLine(null)).toBeNull()
  })
})

describe('resolvePinnedLine', () => {
  it('reuses the line pinned for this session', () => {
    const session = memoryStorage({ [PINNED_KEY]: 'pool-hq' })
    const line = resolvePinnedLine({ courses: [CS445], now: noon, session, local: returning() })
    expect(line.id).toBe('pool-hq')
  })

  it('picks a fresh pool line for a returning student, skipping the last one shown', () => {
    const local = memoryStorage({ [SEEN_KEY]: '1', [LAST_ID_KEY]: POOL_LINES[0].id })
    const line = resolvePinnedLine({ courses: [CS445], now: noon, session: memoryStorage(), local, random: () => 0 })
    expect(POOL_LINES).toContain(line)
    expect(line.id).not.toBe(POOL_LINES[0].id)
  })

  it('shows the welcome line on a first visit', () => {
    const line = resolvePinnedLine({ courses: [CS445], now: noon, session: memoryStorage(), local: memoryStorage() })
    expect(line.id).toBe('first-1')
  })

  it('re-picks when the pinned id no longer exists', () => {
    const session = memoryStorage({ [PINNED_KEY]: 'retired-line' })
    const line = resolvePinnedLine({ courses: [CS445], now: noon, session, local: returning(), random: () => 0 })
    expect(POOL_LINES).toContain(line)
  })

  it('still returns a greeting when storage is missing or throws', () => {
    for (const storage of [null, brokenStorage]) {
      const line = resolvePinnedLine({ courses: [CS445], now: noon, session: storage, local: storage, random: () => 0 })
      expect(POOL_LINES).toContain(line) // not treated as a first visit without working storage
    }
  })
})

describe('rememberPinnedLine / clearPinnedGreeting', () => {
  it('records the pinned line, the last id and the seen flag', () => {
    const session = memoryStorage()
    const local = memoryStorage()
    rememberPinnedLine(POOL_LINES[2], { session, local })
    expect(session.data.get(PINNED_KEY)).toBe(POOL_LINES[2].id)
    expect(local.data.get(LAST_ID_KEY)).toBe(POOL_LINES[2].id)
    expect(local.data.get(SEEN_KEY)).toBe('1')
  })

  it('clearing makes the next resolve pick a new line that is not the previous one', () => {
    const session = memoryStorage()
    const local = memoryStorage()
    const first = resolvePinnedLine({ courses: [CS445], now: noon, session, local: returning(), random: () => 0 })
    rememberPinnedLine(first, { session, local })
    clearPinnedGreeting(session)
    expect(session.data.has(PINNED_KEY)).toBe(false)

    const next = resolvePinnedLine({ courses: [CS445], now: noon, session, local, random: () => 0 })
    expect(next.id).not.toBe(first.id)
  })

  it('ignores missing or throwing storage', () => {
    expect(() => rememberPinnedLine(POOL_LINES[0], { session: brokenStorage, local: null })).not.toThrow()
    expect(() => rememberPinnedLine(null, { session: null, local: null })).not.toThrow()
    expect(() => clearPinnedGreeting(brokenStorage)).not.toThrow()
    expect(() => clearPinnedGreeting(null)).not.toThrow()
  })
})

describe('markFirstLogin', () => {
  it('makes the next pick the "Welcome aboard" line after onboarding', () => {
    const session = memoryStorage({ [PINNED_KEY]: 'pool-hq' })
    const local = returning()
    markFirstLogin({ session, local })
    expect(session.getItem(PINNED_KEY)).toBeNull()
    expect(local.getItem(SEEN_KEY)).toBeNull()
    const line = resolvePinnedLine({ courses: [CS445], now: noon, session, local })
    expect(line.id).toBe('first-1')
  })

  it('keeps the last-shown id so a repeat welcome falls through to another line', () => {
    const local = memoryStorage({ [SEEN_KEY]: '1', [LAST_ID_KEY]: 'first-1' })
    markFirstLogin({ session: memoryStorage(), local })
    const line = resolvePinnedLine({ courses: [CS445], now: noon, session: memoryStorage(), local, random: () => 0 })
    expect(line.id).not.toBe('first-1')
  })

  it('survives missing or broken storage', () => {
    expect(() => markFirstLogin({ session: null, local: null })).not.toThrow()
    expect(() => markFirstLogin({ session: brokenStorage, local: brokenStorage })).not.toThrow()
  })
})

describe('seedFromId', () => {
  it('is stable and within [0, 1)', () => {
    for (const line of POOL_LINES) {
      const seed = seedFromId(line.id)
      expect(seed).toBe(seedFromId(line.id))
      expect(seed).toBeGreaterThanOrEqual(0)
      expect(seed).toBeLessThan(1)
    }
  })

  it('handles empty and non-string input', () => {
    expect(seedFromId('')).toBe(0)
    expect(seedFromId(42)).toBe(seedFromId('42'))
  })
})
