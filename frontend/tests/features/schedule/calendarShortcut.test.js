import { describe, expect, it } from '@jest/globals'
import { pickCalendarShortcut } from '../../../src/features/schedule/calendarShortcut'

const d = (y, m, day, h = 0) => new Date(y, m - 1, day, h)
const today = d(2026, 11, 30, 15)
const spring = { semester: { id: 'spring27', name: 'Spring 2027' }, classCount: 1, firstClassDate: d(2027, 1, 21) }

describe('pickCalendarShortcut', () => {
  it('offers the upcoming semester while today is on screen', () => {
    expect(pickCalendarShortcut({ visibleRange: { start: d(2026, 11, 29), end: d(2026, 12, 5) }, today, upcoming: spring }))
      .toEqual({ kind: 'semester', semester: spring.semester })
  })

  it('offers Today, pointing back, after scrolling ahead (even when a semester could be offered)', () => {
    expect(pickCalendarShortcut({ visibleRange: { start: d(2027, 1, 17), end: d(2027, 1, 23) }, today, upcoming: spring }))
      .toEqual({ kind: 'today', direction: 'back' })
  })

  it('offers Today, pointing forward, after scrolling into the past', () => {
    expect(pickCalendarShortcut({ visibleRange: { start: d(2026, 9, 6), end: d(2026, 9, 12) }, today }))
      .toEqual({ kind: 'today', direction: 'forward' })
  })

  it('edge cases: today as the first or last visible day counts as on screen, whatever the time', () => {
    expect(pickCalendarShortcut({ visibleRange: { start: d(2026, 11, 30), end: d(2026, 12, 2) }, today })).toBeNull()
    expect(pickCalendarShortcut({ visibleRange: { start: d(2026, 11, 28), end: d(2026, 11, 30) }, today: d(2026, 11, 30, 23) })).toBeNull()
  })

  it('failure cases: nothing before the grid has measured, or with nothing to offer', () => {
    expect(pickCalendarShortcut({ visibleRange: null, today, upcoming: spring })).toBeNull()
    expect(pickCalendarShortcut({ visibleRange: { start: d(2026, 11, 29), end: d(2026, 12, 5) }, today, upcoming: null })).toBeNull()
  })
})
