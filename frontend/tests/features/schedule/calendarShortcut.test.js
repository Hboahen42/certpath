import { describe, expect, it } from '@jest/globals'
import { pickCalendarShortcut } from '../../../src/features/schedule/calendarShortcut'

const d = (y, m, day, h = 0) => new Date(y, m - 1, day, h)
const today = d(2026, 11, 30, 15)

describe('pickCalendarShortcut', () => {
  it('does not offer a shortcut while today is already on screen', () => {
    expect(pickCalendarShortcut({ visibleRange: { start: d(2026, 11, 29), end: d(2026, 12, 5) }, today }))
      .toBeNull()
  })

  it('offers Today, pointing back, after scrolling ahead', () => {
    expect(pickCalendarShortcut({ visibleRange: { start: d(2027, 1, 17), end: d(2027, 1, 23) }, today }))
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

  it('offers nothing before the grid has measured', () => {
    expect(pickCalendarShortcut({ visibleRange: null, today })).toBeNull()
  })
})
