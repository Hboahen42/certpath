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

describe('pickCalendarShortcut: back to the selected semester', () => {
  const spring = { id: 'spring', name: 'Spring 2027' }
  const selected = { semester: spring, range: { start: d(2027, 1, 1), end: d(2027, 5, 31, 23) } }
  const december = d(2026, 12, 5, 10)

  it('AC-4.7 after pressing Today outside the only semester, the pill offers that semester, pointing forward', () => {
    const thisWeek = { start: d(2026, 11, 29), end: d(2026, 12, 5) }
    expect(pickCalendarShortcut({ visibleRange: thisWeek, today: december, selected }))
      .toEqual({ kind: 'semester', semester: spring, direction: 'forward' })
  })

  it('AC-4.7 points back when the visible weeks are after the semester', () => {
    const july = { start: d(2027, 7, 4), end: d(2027, 7, 10) }
    expect(pickCalendarShortcut({ visibleRange: july, today: december, selected }))
      .toEqual({ kind: 'semester', semester: spring, direction: 'back' })
  })

  it('edge cases: inside the semester it is Today again, and a week touching the semester counts as inside', () => {
    expect(pickCalendarShortcut({ visibleRange: { start: d(2027, 2, 7), end: d(2027, 2, 13) }, today: december, selected }))
      .toEqual({ kind: 'today', direction: 'back' })
    expect(pickCalendarShortcut({ visibleRange: { start: d(2026, 12, 27), end: d(2027, 1, 2) }, today: december, selected }))
      .toEqual({ kind: 'today', direction: 'back' })
  })

  it('edge case: when today is inside the semester, Today wins (it leads back into the semester too)', () => {
    const february = d(2027, 2, 10)
    expect(pickCalendarShortcut({ visibleRange: { start: d(2027, 7, 4), end: d(2027, 7, 10) }, today: february, selected }))
      .toEqual({ kind: 'today', direction: 'back' })
  })

  it('failure case: without a selected semester or range, only Today is offered', () => {
    const thisWeek = { start: d(2026, 11, 29), end: d(2026, 12, 5) }
    expect(pickCalendarShortcut({ visibleRange: thisWeek, today: december, selected: null })).toBeNull()
    expect(pickCalendarShortcut({ visibleRange: thisWeek, today: december, selected: { semester: spring, range: null } })).toBeNull()
  })
})
