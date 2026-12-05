import { describe, expect, it } from '@jest/globals'
import {
  addDays,
  dateOrdinal,
  formatDateKey,
  formatRangeLabel,
  getEarliestMeetingStart,
  getSemesterJumpTarget,
  getSemesterSpan,
  getViewAnchor,
  layoutDayEvents,
  startOfWeek,
} from '../../../src/features/schedule/calendarLayout'
import { MOCK_COURSES } from '../../../src/features/schedule/courseModel'

const meeting = (id, days, startTime, endTime, extra = {}) => ({
  id, days, startTime, endTime, location: null, startDate: null, endDate: null, type: null, ...extra,
})
const course = (id, ...meetings) => ({ id, courseCode: `XX${id}`, meetings })
const ev = (c, m = c.meetings[0]) => ({ course: c, meeting: m })

// Nov 2026: Sun 15, Mon 16, Wed 18, Sat 21. Jan 2027: Sun 17, Mon 18, Thu 21.
const day = (y, m, d) => new Date(y, m - 1, d)
const iso = date => formatDateKey(date)

describe('date helpers', () => {
  it('adds days across month and DST boundaries', () => {
    expect(iso(addDays(day(2026, 10, 31), 1))).toBe('2026-11-1')
    expect(iso(addDays(day(2027, 3, 13), 2))).toBe('2027-3-15') // US DST starts Mar 14, 2027
    expect(dateOrdinal(day(2027, 3, 15)) - dateOrdinal(day(2027, 3, 13))).toBe(2)
  })

  it('finds the Sunday that starts the week', () => {
    expect(iso(startOfWeek(day(2026, 11, 18)))).toBe('2026-11-15')
    expect(iso(startOfWeek(day(2026, 11, 15)))).toBe('2026-11-15')
  })
})

describe('formatRangeLabel', () => {
  it('shows both dates in full by default', () => {
    expect(formatRangeLabel(day(2026, 11, 15), day(2026, 11, 21))).toBe('Nov 15 – Nov 21')
  })

  it('drops the repeated month in the short form, but not across months or years', () => {
    expect(formatRangeLabel(day(2026, 11, 15), day(2026, 11, 21), { short: true })).toBe('Nov 15 – 21')
    expect(formatRangeLabel(day(2026, 11, 30), day(2026, 12, 2), { short: true })).toBe('Nov 30 – Dec 2')
    expect(formatRangeLabel(day(2026, 12, 30), day(2027, 1, 1), { short: true })).toBe('Dec 30 – Jan 1')
  })

  it('shows a single date when start and end are the same day', () => {
    expect(formatRangeLabel(day(2026, 11, 15), new Date(2026, 10, 15, 18), { short: true })).toBe('Nov 15')
  })
})

describe('getViewAnchor', () => {
  it('AC-4.3 week view starts on Sunday', () => {
    expect(iso(getViewAnchor(day(2027, 1, 21), 'week'))).toBe('2027-1-17')
  })

  it('5-day view starts on Monday for weekdays, on the date itself for weekends', () => {
    expect(iso(getViewAnchor(day(2027, 1, 21), '5day'))).toBe('2027-1-18')
    expect(iso(getViewAnchor(day(2026, 11, 21), '5day'))).toBe('2026-11-21')
  })

  it('3-day view starts on the date itself, at midnight', () => {
    const anchor = getViewAnchor(new Date(2027, 0, 21, 15, 30), '3day')
    expect(iso(anchor)).toBe('2027-1-21')
    expect(anchor.getHours()).toBe(0)
  })
})

describe('layoutDayEvents', () => {
  const geometry = laid => laid.map(e => [e.course.id, Math.round(e.left), Math.round(e.width), e.isConflicting])
  // No two overlapping blocks may share horizontal space.
  const expectNoCovering = laid => {
    for (let i = 0; i < laid.length; i += 1) {
      for (let j = i + 1; j < laid.length; j += 1) {
        const [a, b] = [laid[i], laid[j]]
        const timeOverlap = a.start < b.end && b.start < a.end
        const spaceOverlap = a.left < b.left + b.width - 0.001 && b.left < a.left + a.width - 0.001
        expect(timeOverlap && spaceOverlap).toBe(false)
      }
    }
  }

  it('gives non-overlapping events the full width', () => {
    const a = course(1, meeting('a', '1', '09:00', '10:00'))
    const b = course(2, meeting('b', '1', '10:00', '11:00'))
    expect(geometry(layoutDayEvents([ev(b), ev(a)]))).toEqual([[1, 0, 100, false], [2, 0, 100, false]])
  })

  it('AC-4.2 puts two overlapping classes side by side, whenever they start', () => {
    const a = course(1, meeting('a', '1', '09:00', '10:00'))
    const b = course(2, meeting('b', '1', '09:45', '10:30'))
    const c = course(3, meeting('c', '1', '13:00', '14:00'))
    expect(geometry(layoutDayEvents([ev(a), ev(b), ev(c)]))).toEqual([
      [1, 0, 50, true], [2, 50, 50, true], [3, 0, 100, false],
    ])
  })

  it('splits a three-way overlap into thirds (CS 480 2:00, CS 591 2:30, CS 495 3:00)', () => {
    const a = course(1, meeting('a', '1', '14:00', '15:50'))
    const b = course(2, meeting('b', '1', '14:30', '15:50'))
    const c = course(3, meeting('c', '1', '15:00', '15:50'))
    const laid = layoutDayEvents([ev(c), ev(a), ev(b)])
    expect(geometry(laid)).toEqual([[1, 0, 33, true], [2, 33, 33, true], [3, 67, 33, true]])
    expectNoCovering(laid)
  })

  it('reuses a freed column and stretches into free columns on the right', () => {
    // A (9–12) takes column 1. B (9–10), C (10–11) and D (11–12) share column 2 one after another.
    // E (9:30–10:30) overlaps A and B, so it needs column 3; D starts after E ends, so it stretches over 2 and 3.
    const a = course(1, meeting('a', '1', '09:00', '12:00'))
    const b = course(2, meeting('b', '1', '09:00', '10:00'))
    const e = course(5, meeting('e', '1', '09:30', '10:30'))
    const c = course(3, meeting('c', '1', '10:00', '11:00'))
    const d = course(4, meeting('d', '1', '11:00', '12:00'))
    const laid = layoutDayEvents([ev(a), ev(b), ev(c), ev(d), ev(e)])
    expect(geometry(laid)).toEqual([
      [1, 0, 33, true], [2, 33, 33, true], [5, 67, 33, true], [3, 33, 33, true], [4, 33, 67, true],
    ])
    expectNoCovering(laid)
  })

  it('edge case: five stacked overlaps get five columns and the next class gets the full width again', () => {
    const many = [0, 1, 2, 3, 4].map(i => course(i + 1, meeting(`m${i}`, '1', `${String(9 + i).padStart(2, '0')}:00`, '18:00')))
    const later = course(9, meeting('z', '1', '18:00', '19:00'))
    const laid = layoutDayEvents([...many.map(c => ev(c)), ev(later)])
    expect(laid.slice(0, 5).map(e => Math.round(e.width))).toEqual([20, 20, 20, 20, 20])
    expect(geometry(laid).at(-1)).toEqual([9, 0, 100, false])
    expectNoCovering(laid)
  })

  it('does not mark two meetings of the same course as conflicting, but still keeps them apart', () => {
    const labCourse = course(1, meeting('lecture', '1', '09:00', '10:00'), meeting('lab', '1', '09:30', '11:00'))
    const laid = layoutDayEvents([ev(labCourse, labCourse.meetings[0]), ev(labCourse, labCourse.meetings[1])])
    expect(laid.every(e => !e.isConflicting)).toBe(true)
    expectNoCovering(laid)
  })

  it('skips unscheduled meetings and handles an empty day', () => {
    const online = course(1, meeting('w', '', null, null))
    expect(layoutDayEvents([ev(online)])).toEqual([])
    expect(layoutDayEvents([])).toEqual([])
  })
})

describe('getEarliestMeetingStart', () => {
  const cs = course(1, meeting('a', '135', '09:00', '10:00'))
  const ma = course(2, meeting('b', '24', '10:30', '11:45'))
  const events = [ev(cs), ev(ma)]

  it('uses every given date, not just one', () => {
    // Thu Nov 19 has only MA223 (10:30), but the visible week also has CS445 (9:00).
    expect(getEarliestMeetingStart(events, [day(2026, 11, 19)])).toBe(630)
    expect(getEarliestMeetingStart(events, [day(2026, 11, 16), day(2026, 11, 19)])).toBe(540)
  })

  it('returns null when nothing meets on those dates', () => {
    expect(getEarliestMeetingStart(events, [day(2026, 11, 21)])).toBeNull()
    expect(getEarliestMeetingStart([], [day(2026, 11, 16)])).toBeNull()
  })
})

describe('getSemesterSpan / getSemesterJumpTarget', () => {
  const fall = MOCK_COURSES.filter(c => c.semester === 'fall2026')
  const spring = MOCK_COURSES.filter(c => c.semester === 'spring2027')
  const today = new Date(2026, 10, 18, 12, 0)

  it('finds the first class date (not just the start date) and the last end date', () => {
    // Spring starts Tue Jan 19, but CS101 first meets Thu Jan 21.
    const span = getSemesterSpan(spring)
    expect(iso(span.firstDate)).toBe('2027-1-21')
    expect(iso(span.lastDate)).toBe('2027-5-14')
  })

  it('stays on today when today is inside the semester', () => {
    const target = getSemesterJumpTarget(fall, today)
    expect(target.isToday).toBe(true)
    expect(iso(target.date)).toBe('2026-11-18')
  })

  it("jumps to the first class of a future or past semester", () => {
    expect(getSemesterJumpTarget(spring, today)).toMatchObject({ isToday: false })
    expect(iso(getSemesterJumpTarget(spring, today).date)).toBe('2027-1-21')
    expect(iso(getSemesterJumpTarget(fall, new Date(2027, 2, 1)).date)).toBe('2026-8-24')
  })

  it('goes to today when nothing in the semester is dated', () => {
    const undated = [course(1, meeting('a', '1', '09:00', '10:00'))]
    const onlineOnly = [course(2, meeting('w', '', null, null, { startDate: '2027-01-19' }))]
    for (const semester of [[], undated, onlineOnly]) {
      expect(getSemesterSpan(semester)).toBeNull()
      expect(getSemesterJumpTarget(semester, today)).toMatchObject({ isToday: true })
    }
  })

  it('ignores hand-entered (undated) classes when placing a semester', () => {
    // Spring's dated CS101 plus a manual class with no dates: still jump to Jan 21.
    const mixed = [...spring, course(9, meeting('m', '1', '09:30', '10:30'))]
    expect(iso(getSemesterSpan(mixed).firstDate)).toBe('2027-1-21')
    expect(getSemesterJumpTarget(mixed, today)).toMatchObject({ isToday: false })
  })

  it('treats a missing end date as ongoing', () => {
    const openEnded = [course(1, meeting('a', '1', '09:00', '10:00', { startDate: '2026-08-24' }))]
    expect(getSemesterSpan(openEnded).lastDate).toBeNull()
    expect(getSemesterJumpTarget(openEnded, new Date(2030, 0, 1)).isToday).toBe(true)
  })
})

describe('getSemesterJumpTarget with a semester date range', () => {
  const today = new Date(2026, 10, 30)
  const spring = { start: new Date(2027, 0, 1), end: new Date(2027, 4, 31, 23, 59, 59, 999) }

  it('jumps to the start of an empty future semester instead of today', () => {
    const target = getSemesterJumpTarget([], today, spring)
    expect(target.isToday).toBe(false)
    expect(target.date).toEqual(new Date(2027, 0, 1))
  })

  it('edge case: stays on today when today is inside the empty semester', () => {
    expect(getSemesterJumpTarget([], new Date(2027, 2, 1), spring)).toMatchObject({ isToday: true })
  })

  it('failure case: without a range, an empty semester still goes to today', () => {
    expect(getSemesterJumpTarget([], today, null)).toMatchObject({ isToday: true })
  })
})
