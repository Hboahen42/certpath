import { describe, expect, it } from '@jest/globals'
import { conflictsWith, findConflicts, getNextClass, getSemesterSummary } from '../../../src/features/schedule/scheduleStats'

const meeting = (id, days, startTime, endTime, extra = {}) => ({
  id, days, startTime, endTime, location: null, startDate: null, endDate: null, type: null, ...extra,
})

// A course with one meeting (the common case in these tests).
const course = (id, days, startTime, endTime, extra = {}) => {
  const { startDate = null, endDate = null, ...courseExtra } = extra
  return {
    id,
    courseCode: `XX${id}`,
    meetings: [meeting(`${id}-m1`, days, startTime, endTime, { startDate, endDate })],
    ...courseExtra,
  }
}

const TBA = meeting('tba', '', null, null, { location: 'WEB' })

// Same shape as the sample courses in courseModel.js.
const CS445 = course(1, '135', '09:00', '10:00', { credits: 3 })
const MA223 = course(2, '24', '10:30', '11:45', { credits: 3 })

// November 16, 2026 is a Monday.
const monday = (hours, minutes) => new Date(2026, 10, 16, hours, minutes)

describe('getSemesterSummary', () => {
  it('totals the mock semester', () => {
    expect(getSemesterSummary([CS445, MA223])).toEqual({
      credits: 6,
      classCount: 2,
      weeklyMinutes: 60 * 3 + 75 * 2,
    })
  })

  it('adds every scheduled meeting and skips online / TBA meetings', () => {
    const lectureAndLab = {
      id: 9,
      credits: 4,
      meetings: [meeting('l', '13', '09:00', '10:15'), meeting('lab', '5', '13:00', '15:00'), TBA],
    }
    expect(getSemesterSummary([lectureAndLab])).toEqual({ credits: 4, classCount: 1, weeklyMinutes: 75 * 2 + 120 })
  })

  it('AC-11.1 counts online-only courses toward credits and classes', () => {
    expect(getSemesterSummary([{ id: 5, credits: 3, meetings: [TBA] }, { id: 6, credits: 1, meetings: [] }]))
      .toEqual({ credits: 4, classCount: 2, weeklyMinutes: 0 })
  })

  it('counts missing credits as 0 and skips invalid times', () => {
    const summary = getSemesterSummary([
      course(3, '1', '09:00', '10:00', { credits: null }),
      course(4, '2', 'soon', '10:00', { credits: 4 }),
      course(5, '3', '11:00', '10:00', { credits: 'abc' }),
    ])
    expect(summary).toEqual({ credits: 4, classCount: 3, weeklyMinutes: 60 })
  })

  it('returns zeros for an empty or invalid list', () => {
    const zero = { credits: 0, classCount: 0, weeklyMinutes: 0 }
    expect(getSemesterSummary([])).toEqual(zero)
    expect(getSemesterSummary(undefined)).toEqual(zero)
  })
})

describe('getNextClass', () => {
  it('finds the earliest meeting still to come today', () => {
    const later = course(3, '1', '13:00', '14:00')
    expect(getNextClass([later, CS445, MA223], monday(8, 40))).toEqual({
      course: CS445,
      meeting: CS445.meetings[0],
      minutesUntil: 20,
    })
  })

  it('looks at every meeting of a course', () => {
    const twoMeetings = { id: 8, meetings: [meeting('a', '1', '08:00', '09:00'), meeting('b', '1', '15:00', '16:00')] }
    expect(getNextClass([twoMeetings], monday(12, 0))).toMatchObject({ meeting: { id: 'b' }, minutesUntil: 180 })
  })

  it('AC-11.2 skips meetings that already started, including one starting this minute', () => {
    expect(getNextClass([CS445], monday(9, 0))).toBeNull()
    expect(getNextClass([CS445], monday(9, 5))).toBeNull()
  })

  it('ignores meetings outside their date range', () => {
    const ended = course(4, '1', '13:00', '14:00', { startDate: '2026-08-24', endDate: '2026-11-13' })
    const notStarted = course(5, '1', '13:00', '14:00', { startDate: '2027-01-19' })
    expect(getNextClass([ended, notStarted], monday(8, 0))).toBeNull()
  })

  it('returns null when nothing else meets today or input is invalid', () => {
    expect(getNextClass([MA223], monday(8, 0))).toBeNull()
    expect(getNextClass([{ id: 6, meetings: [TBA] }], monday(8, 0))).toBeNull()
    expect(getNextClass([], monday(8, 0))).toBeNull()
    expect(getNextClass([CS445], new Date('not a date'))).toBeNull()
    expect(getNextClass(null, monday(8, 0))).toBeNull()
  })
})

describe('findConflicts', () => {
  it('AC-9.1 reports two courses that overlap on the same day', () => {
    const a = course(1, '1', '09:00', '10:00')
    const b = course(2, '1', '09:30', '10:30')
    expect(findConflicts([a, b])).toEqual([{ a: 1, b: 2, days: [1] }])
  })

  it('reports a pair once, listing every shared day across all meetings', () => {
    const a = { id: 1, meetings: [meeting('x', '13', '09:00', '10:00'), meeting('y', '5', '14:00', '15:00')] }
    const b = { id: 2, meetings: [meeting('z', '1', '09:15', '09:45'), meeting('w', '5', '14:30', '15:30')] }
    expect(findConflicts([a, b])).toEqual([{ a: 1, b: 2, days: [1, 5] }])
  })

  it('reports every pair in a three-way overlap', () => {
    const list = [course(1, '2', '10:00', '11:00'), course(2, '2', '10:15', '11:15'), course(3, '2', '10:30', '11:30')]
    expect(findConflicts(list)).toHaveLength(3)
  })

  it('AC-9.4 never reports two meetings of the same course', () => {
    const overlappingSelf = { id: 1, meetings: [meeting('a', '1', '09:00', '10:00'), meeting('b', '1', '09:30', '10:30')] }
    expect(findConflicts([overlappingSelf])).toEqual([])
  })

  it('respects date ranges', () => {
    const fall = course(1, '1', '09:00', '10:00', { startDate: '2026-08-24', endDate: '2026-12-11' })
    const spring = course(2, '1', '09:00', '10:00', { startDate: '2027-01-19', endDate: '2027-05-14' })
    const undated = course(3, '1', '09:30', '10:30')
    expect(findConflicts([fall, spring])).toEqual([])
    expect(findConflicts([fall, undated])).toEqual([{ a: 1, b: 3, days: [1] }])
  })

  it('AC-9.3 ignores a shared weekday that never falls inside both date ranges', () => {
    // Ranges overlap only on Tue Jan 19 – Wed Jan 20, 2027, but both classes meet on Mondays.
    const a = course(1, '1', '09:00', '10:00', { startDate: '2026-08-24', endDate: '2027-01-20' })
    const b = course(2, '1', '09:00', '10:00', { startDate: '2027-01-19', endDate: '2027-05-14' })
    expect(findConflicts([a, b])).toEqual([])

    const wednesday = course(3, '3', '09:00', '10:00', { startDate: '2027-01-19', endDate: '2027-05-14' })
    const wednesdayToo = course(4, '3', '09:30', '10:30', { startDate: '2026-08-24', endDate: '2027-01-20' })
    expect(findConflicts([wednesday, wednesdayToo])).toEqual([{ a: 3, b: 4, days: [3] }]) // Wed Jan 20 is shared
  })

  it('AC-9.2 does not flag back-to-back classes or the same time on different days', () => {
    const early = course(1, '1', '09:00', '10:00')
    const late = course(2, '1', '10:00', '11:00')
    expect(findConflicts([early, late])).toEqual([])
    expect(findConflicts([late, early])).toEqual([]) // order must not matter
    expect(findConflicts([CS445, course(2, '24', '09:00', '10:00')])).toEqual([])
  })

  it('ignores online / TBA meetings, invalid times and bad input', () => {
    expect(findConflicts([{ id: 1, meetings: [TBA] }, { id: 2, meetings: [TBA] }])).toEqual([])
    expect(findConflicts([course(1, '1', '09:00', '10:00'), course(2, '1', 'bad', '10:00')])).toEqual([])
    expect(findConflicts([{ id: 1 }, { id: 2, meetings: null }])).toEqual([])
    expect(findConflicts(undefined)).toEqual([])
  })
})

describe('conflictsWith', () => {
  const lecture = { id: 1, courseCode: 'CS445', meetings: [{ days: '135', startTime: '09:00', endTime: '10:00' }] }
  const lab = { id: 2, courseCode: 'CH185', meetings: [{ days: '2', startTime: '13:00', endTime: '15:00' }] }

  it('names the planned course and the shared days', () => {
    const candidate = { id: 'catalog-9', courseCode: 'HI101', meetings: [{ days: '15', startTime: '09:30', endTime: '10:30' }] }
    const found = conflictsWith(candidate, [lecture, lab])
    expect(found.map(entry => [entry.course.courseCode, entry.days])).toEqual([['CS445', [1, 5]]])
  })

  it('returns [] when the candidate fits, is online, or is missing', () => {
    expect(conflictsWith({ id: 'c', meetings: [{ days: '4', startTime: '09:00', endTime: '10:00' }] }, [lecture, lab])).toEqual([])
    expect(conflictsWith({ id: 'c', meetings: [{ days: '', startTime: null, endTime: null }] }, [lecture])).toEqual([])
    expect(conflictsWith(null, [lecture])).toEqual([])
    expect(conflictsWith(lecture, null)).toEqual([])
  })
})
