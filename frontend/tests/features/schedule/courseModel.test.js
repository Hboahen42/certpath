import { describe, expect, it } from '@jest/globals'
import {
  courseLabel,
  formatCourseCode,
  getInstructors,
  MOCK_COURSES,
  dateRangesOverlap,
  formatMeetingDates,
  formatMeetingDays,
  getMeetingDays,
  getMeetingRange,
  getDisplayMeetings,
  hasScheduledMeeting,
  intersectDateRanges,
  isMeetingOnDate,
  isScheduledMeeting,
  normalizeCourse,
  toISODate,
  weekdaysInDateRange,
} from '../../../src/features/schedule/courseModel'

const lecture = { id: 'a', days: '4', startTime: '09:30', endTime: '10:45', startDate: '2027-01-19', endDate: '2027-05-14' }
const online = { id: 'b', days: '', startTime: null, endTime: null, location: 'WEB' }

// 2027: Jan 14, Jan 21, May 13 and May 20 are Thursdays; Jan 19 is a Tuesday.
const day = (year, month, date) => new Date(year, month - 1, date)

describe('toISODate', () => {
  it('formats the local calendar date', () => {
    expect(toISODate(day(2027, 1, 9))).toBe('2027-01-09')
    expect(toISODate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })

  it('returns null for invalid input', () => {
    expect(toISODate(new Date('nope'))).toBeNull()
    expect(toISODate('2027-01-09')).toBeNull()
  })
})

describe('getMeetingDays', () => {
  it('parses weekday digits and removes duplicates', () => {
    expect(getMeetingDays({ days: '1351' })).toEqual([1, 3, 5])
  })

  it('ignores characters that are not weekdays 0–6', () => {
    expect(getMeetingDays({ days: '17x9' })).toEqual([1])
  })

  it('returns an empty list for missing days', () => {
    expect(getMeetingDays({ days: '' })).toEqual([])
    expect(getMeetingDays({})).toEqual([])
    expect(getMeetingDays(null)).toEqual([])
  })
})

describe('getMeetingRange / isScheduledMeeting', () => {
  it('accepts a meeting with days and a positive time range', () => {
    expect(getMeetingRange(lecture)).toEqual({ start: 570, end: 645 })
    expect(isScheduledMeeting(lecture)).toBe(true)
  })

  it('treats online / TBA meetings as unscheduled', () => {
    expect(getMeetingRange(online)).toBeNull()
    expect(isScheduledMeeting(online)).toBe(false)
    expect(isScheduledMeeting({ days: '', startTime: '09:00', endTime: '10:00' })).toBe(false) // no days
    expect(isScheduledMeeting({ days: '5', startTime: null, endTime: null })).toBe(false) // no times
  })

  it('rejects zero-length, reversed and malformed times', () => {
    expect(getMeetingRange({ startTime: '10:00', endTime: '10:00' })).toBeNull()
    expect(getMeetingRange({ startTime: '11:00', endTime: '10:00' })).toBeNull()
    expect(isScheduledMeeting({ days: '1', startTime: '9:00', endTime: '10:00' })).toBe(false)
    expect(isScheduledMeeting(undefined)).toBe(false)
  })
})

describe('dateRangesOverlap', () => {
  it('detects overlapping and disjoint ranges', () => {
    const spring = { startDate: '2027-01-19', endDate: '2027-05-14' }
    expect(dateRangesOverlap(spring, { startDate: '2027-03-01', endDate: '2027-06-30' })).toBe(true)
    expect(dateRangesOverlap(spring, { startDate: '2026-08-24', endDate: '2026-12-11' })).toBe(false)
  })

  it('counts a shared boundary day as overlapping', () => {
    expect(dateRangesOverlap({ endDate: '2027-03-10' }, { startDate: '2027-03-10' })).toBe(true)
  })

  it('treats missing bounds as open-ended', () => {
    expect(dateRangesOverlap({}, { startDate: '2027-01-19', endDate: '2027-05-14' })).toBe(true)
    expect(dateRangesOverlap({ startDate: '2027-06-01' }, { endDate: '2027-05-14' })).toBe(false)
    expect(dateRangesOverlap(null, undefined)).toBe(true)
  })
})

describe('weekdaysInDateRange', () => {
  it('lists the weekdays inside a short range', () => {
    // Tue Jan 19 – Wed Jan 20, 2027
    expect(weekdaysInDateRange('2027-01-19', '2027-01-20')).toEqual([2, 3])
  })

  it('returns every weekday for a week or more, or an open-ended range', () => {
    expect(weekdaysInDateRange('2027-01-19', '2027-05-14')).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(weekdaysInDateRange(null, '2027-01-20')).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('returns nothing for a reversed range', () => {
    expect(weekdaysInDateRange('2027-01-20', '2027-01-19')).toEqual([])
  })
})

describe('intersectDateRanges', () => {
  it('takes the later start and the earlier end', () => {
    expect(intersectDateRanges(
      { startDate: '2027-01-19', endDate: '2027-05-14' },
      { startDate: '2027-03-01', endDate: '2027-06-30' },
    )).toEqual({ startDate: '2027-03-01', endDate: '2027-05-14' })
  })

  it('keeps open-ended bounds open', () => {
    expect(intersectDateRanges({}, { endDate: '2027-05-14' })).toEqual({ startDate: null, endDate: '2027-05-14' })
    expect(intersectDateRanges(null, undefined)).toEqual({ startDate: null, endDate: null })
  })
})

describe('isMeetingOnDate', () => {
  it('AC-4.1 is true on a matching weekday inside the date range, boundaries included', () => {
    expect(isMeetingOnDate(lecture, day(2027, 1, 21))).toBe(true)
    expect(isMeetingOnDate(lecture, day(2027, 5, 13))).toBe(true)
    expect(isMeetingOnDate({ ...lecture, startDate: '2027-01-21' }, day(2027, 1, 21))).toBe(true)
  })

  it('is false outside the date range or on another weekday', () => {
    expect(isMeetingOnDate(lecture, day(2027, 1, 14))).toBe(false) // before start
    expect(isMeetingOnDate(lecture, day(2027, 5, 20))).toBe(false) // after end
    expect(isMeetingOnDate(lecture, day(2027, 1, 19))).toBe(false) // Tuesday
  })

  it('is open-ended without dates, and false for unscheduled meetings or bad dates', () => {
    expect(isMeetingOnDate({ days: '4', startTime: '09:30', endTime: '10:45' }, day(2030, 1, 3))).toBe(true)
    expect(isMeetingOnDate(online, day(2027, 1, 21))).toBe(false)
    expect(isMeetingOnDate(lecture, new Date('nope'))).toBe(false)
  })
})

describe('getDisplayMeetings', () => {
  it('AC-4.4 drops the online meeting of a flex course (class time + online)', () => {
    expect(hasScheduledMeeting({ meetings: [lecture, online] })).toBe(true)
    expect(getDisplayMeetings({ meetings: [online, lecture] })).toEqual([lecture])
  })

  it('keeps every meeting of a course with no set time', () => {
    const tba = { id: 'c', days: '', startTime: null, endTime: null, location: 'TBA' }
    expect(hasScheduledMeeting({ meetings: [online, tba] })).toBe(false)
    expect(getDisplayMeetings({ meetings: [online, tba] })).toEqual([online, tba])
  })

  it('keeps all scheduled meetings when there are several', () => {
    const lab = { ...lecture, id: 'd', days: '2' }
    expect(getDisplayMeetings({ meetings: [lecture, online, lab] })).toEqual([lecture, lab])
  })

  it('treats a meeting with days but an invalid time as no set time', () => {
    const broken = { id: 'e', days: '1', startTime: '11:00', endTime: '10:00' }
    expect(getDisplayMeetings({ meetings: [broken, online] })).toEqual([broken, online])
  })

  it("hides partial day/time meetings from a flex section's displayed schedule", () => {
    const timeWithoutDays = { id: 'f', days: '', startTime: '08:00', endTime: '15:00' }
    const daysWithoutTime = { id: 'g', days: '5', startTime: null, endTime: null }

    expect(getDisplayMeetings({ meetings: [lecture, timeWithoutDays, daysWithoutTime] })).toEqual([lecture])
    expect(getDisplayMeetings({ meetings: [timeWithoutDays] })).toEqual([timeWithoutDays])
  })

  it('handles missing or empty meetings', () => {
    expect(getDisplayMeetings({ meetings: [] })).toEqual([])
    expect(getDisplayMeetings({})).toEqual([])
    expect(getDisplayMeetings(null)).toEqual([])
    expect(hasScheduledMeeting(undefined)).toBe(false)
  })
})

describe('normalizeCourse', () => {
  it('converts the legacy flat shape into one meeting', () => {
    const course = normalizeCourse({
      id: 7, courseCode: 'CS445', title: 'Data Structures', days: '135', startTime: '09:00', endTime: '10:00', location: 'Dunn 101',
    })
    expect(course).toEqual({
      id: 7,
      courseCode: 'CS445',
      title: 'Data Structures',
      sectionId: null,
      crn: null,
      meetings: [{ id: '7-m1', days: '135', startTime: '09:00', endTime: '10:00', location: 'Dunn 101', startDate: null, endDate: null, type: null, instructor: null }],
    })
    expect(course).not.toHaveProperty('startTime')
  })

  it('keeps the meetings shape, filling ids and defaults', () => {
    const course = normalizeCourse({ id: 9, courseCode: 'CS101', sectionId: 4, crn: '22920', meetings: [lecture, { days: '' }] })
    expect(course.sectionId).toBe(4)
    expect(course.crn).toBe('22920')
    expect(course.meetings[0]).toMatchObject({ id: 'a', days: '4', startDate: '2027-01-19', location: null })
    expect(course.meetings[1]).toEqual({
      id: '9-m2', days: '', startTime: null, endTime: null, location: null, startDate: null, endDate: null, type: null, instructor: null,
    })
  })

  it('allows courses with no meetings and nulls out invalid times and dates', () => {
    expect(normalizeCourse({ id: 1, courseCode: 'CS101' }).meetings).toEqual([])
    const [meeting] = normalizeCourse({
      id: 2, meetings: [{ days: '1x', startTime: '9am', endTime: '25:00', startDate: 'Jan 19', location: '  ' }],
    }).meetings
    expect(meeting).toMatchObject({ days: '1', startTime: null, endTime: null, startDate: null, location: null })
  })

  it('throws for non-object input', () => {
    expect(() => normalizeCourse(null)).toThrow(TypeError)
    expect(() => normalizeCourse('CS101')).toThrow(TypeError)
  })
})

describe('formatMeetingDays', () => {
  it('lists day names Monday-first', () => {
    expect(formatMeetingDays({ days: '531' })).toBe('Monday, Wednesday, Friday')
    expect(formatMeetingDays({ days: '06' })).toBe('Saturday, Sunday')
  })

  it('returns an empty string without days', () => {
    expect(formatMeetingDays(online)).toBe('')
  })

  it('can use short names', () => {
    expect(formatMeetingDays({ days: '531' }, { short: true })).toBe('Mon, Wed, Fri')
    expect(formatMeetingDays(online, { short: true })).toBe('')
  })
})

describe('formatMeetingDates', () => {
  it('formats ranges within one year and across years', () => {
    expect(formatMeetingDates(lecture)).toBe('Jan 19 – May 14, 2027')
    expect(formatMeetingDates({ startDate: '2026-08-24', endDate: '2027-01-08' })).toBe('Aug 24, 2026 – Jan 8, 2027')
  })

  it('handles open-ended ranges', () => {
    expect(formatMeetingDates({ startDate: '2027-01-19' })).toBe('From Jan 19, 2027')
    expect(formatMeetingDates({ endDate: '2027-05-14' })).toBe('Until May 14, 2027')
  })

  it('returns null without valid dates', () => {
    expect(formatMeetingDates({})).toBeNull()
    expect(formatMeetingDates({ startDate: 'Jan 19, 2027' })).toBeNull()
    expect(formatMeetingDates(null)).toBeNull()
  })
})

describe('MOCK_COURSES', () => {
  it('are normalized, with unique meeting ids', () => {
    const ids = MOCK_COURSES.flatMap(course => course.meetings.map(meeting => meeting.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const course of MOCK_COURSES) expect(normalizeCourse(course)).toEqual(course)
  })

  it('include a course with both a scheduled and an online meeting', () => {
    const cs101 = MOCK_COURSES.find(course => course.courseCode === 'CS101')
    expect(cs101.meetings.filter(isScheduledMeeting)).toHaveLength(1)
    expect(cs101.meetings).toHaveLength(2)
    expect(getDisplayMeetings(cs101)).toEqual(cs101.meetings.filter(isScheduledMeeting))
  })
})

describe('course labels', () => {
  it('formats codes with a space and adds the catalog section', () => {
    expect(formatCourseCode('CS480')).toBe('CS 480')
    expect(formatCourseCode(' ma223 ')).toBe('MA 223')
    expect(courseLabel({ courseCode: 'CS480', section: 'FX2' })).toBe('CS 480-FX2')
    expect(courseLabel({ courseCode: 'HI101', section: null })).toBe('HI 101')
  })

  it('edge/failure cases: unknown formats pass through; missing values are empty', () => {
    expect(formatCourseCode('Capstone')).toBe('Capstone')
    expect(formatCourseCode(null)).toBe('')
    expect(courseLabel(null)).toBe('')
  })

  it('getInstructors drops "(P)", TBA/Staff and duplicates', () => {
    expect(getInstructors({ meetings: [
      { instructor: 'James L Caldwell (P)' }, { instructor: 'James L Caldwell (P)' }, { instructor: 'TBA' }, { instructor: null }, { instructor: 'Ada Lovelace' },
    ] })).toEqual(['James L Caldwell', 'Ada Lovelace'])
    expect(getInstructors(null)).toEqual([])
  })
})
