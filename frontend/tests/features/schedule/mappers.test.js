import { describe, expect, it } from '@jest/globals'
import {
  catalogResultsFromRows,
  catalogTermsFromRows,
  courseFromCatalogSection,
  isAnytimeMeeting,
  meetingFromRow,
  plannedCourseFromRow,
  plannedCourseToRow,
  plannedMeetingToRow,
  semesterFromRow,
  termLabel,
} from '../../../src/features/schedule/mappers'
import { mapPlanError, sanitizeSearchQuery, PLAN_GENERIC_ERROR, PLAN_NETWORK_ERROR } from '../../../src/features/schedule/planErrors'
import { findConflicts } from '../../../src/features/schedule/scheduleStats'

const sectionMeeting = (overrides = {}) => ({
  id: 7, meeting_order: 1, location: 'Dempster Hall 026', meeting_type: 'Lecture Only Course',
  day_numbers: [4], start_time: '09:30:00', end_time: '10:45:00', start_date: '2027-01-19', end_date: '2027-05-14',
  ...overrides,
})

describe('plannedCourseFromRow', () => {
  it('maps a manual course with its planned meetings', () => {
    const course = plannedCourseFromRow({
      id: 10, semester_id: 3, section_id: null, course_code: 'CS445', title: 'Data Structures', credits: '3.0', status: 'planned',
      planned_meetings: [
        { id: 22, day_numbers: [], start_time: null, end_time: null, location: 'WEB', start_date: null, end_date: null, meeting_type: null },
        { id: 21, day_numbers: [5, 1, 3], start_time: '09:00:00', end_time: '10:00:00', location: 'Dunn 101', start_date: null, end_date: null, meeting_type: null },
      ],
      course_sections: null,
    })
    expect(course).toMatchObject({ id: 10, courseCode: 'CS445', credits: 3, semester: 3, sectionId: null, crn: null })
    expect(course.meetings).toEqual([
      { id: 'm21', days: '135', startTime: '09:00', endTime: '10:00', location: 'Dunn 101', startDate: null, endDate: null, type: null, instructor: null },
      { id: 'm22', days: '', startTime: null, endTime: null, location: 'WEB', startDate: null, endDate: null, type: null, instructor: null },
    ])
  })

  it('maps a catalog course from its section meetings (not planned_meetings)', () => {
    const course = plannedCourseFromRow({
      id: 11, semester_id: 3, section_id: 99, course_code: 'CS155', title: 'Programming', credits: null,
      planned_meetings: [],
      course_sections: {
        id: 99, crn: '12345', section: '758', credit_hours: 3,
        section_meetings: [
          sectionMeeting({ id: 8, meeting_order: 2, day_numbers: [], start_time: null, end_time: null, location: 'WEB' }),
          sectionMeeting(),
        ],
      },
    })
    expect(course).toMatchObject({ sectionId: 99, crn: '12345', section: '758', credits: 3 })
    expect(course.meetings.map(m => [m.days, m.startTime, m.location])).toEqual([['4', '09:30', 'Dempster Hall 026'], ['', null, 'WEB']])
    expect(course.meetings[0]).toMatchObject({ startDate: '2027-01-19', endDate: '2027-05-14', type: 'Lecture Only Course' })
  })

  it('edge case: the SEMO "12:00 am - 11:59 pm every day" online meeting has no set time and never conflicts', () => {
    expect(isAnytimeMeeting({ start_time: '00:00:00', end_time: '23:59:00' })).toBe(true)
    const anytime = meetingFromRow(sectionMeeting({ day_numbers: [0, 1, 2, 3, 4, 5, 6], start_time: '00:00:00', end_time: '23:59:00', location: 'WEB' }))
    expect(anytime).toMatchObject({ days: '', startTime: null, endTime: null, location: 'WEB' })
    const online = plannedCourseFromRow({ id: 1, semester_id: 1, course_code: 'BA490', title: 'x', course_sections: { id: 1, section_meetings: [sectionMeeting({ day_numbers: [0, 1, 2, 3, 4, 5, 6], start_time: '00:00:00', end_time: '23:59:00' })] } })
    const lecture = plannedCourseFromRow({ id: 2, semester_id: 1, course_code: 'CS445', title: 'y', planned_meetings: [{ id: 1, day_numbers: [4], start_time: '09:30:00', end_time: '10:45:00' }] })
    expect(findConflicts([online, lecture])).toEqual([])
  })

  it('failure cases: rows without an id or code become null; junk day numbers are dropped', () => {
    expect(plannedCourseFromRow(null)).toBeNull()
    expect(plannedCourseFromRow({ course_code: 'CS445' })).toBeNull()
    expect(plannedCourseFromRow({ id: 1, course_code: 42 })).toBeNull()
    expect(meetingFromRow({ id: 1, day_numbers: [1, 9, -1, 'x', 1], start_time: 'bad', end_time: null }).days).toBe('1')
  })
})

describe('plannedMeetingToRow / plannedCourseToRow', () => {
  it('converts a scheduled meeting', () => {
    expect(plannedMeetingToRow({ days: '531', startTime: '09:00', endTime: '09:50', location: ' Dunn 101 ', startDate: '2027-01-19', endDate: '2027-05-14', type: '' }))
      .toEqual({ day_numbers: [1, 3, 5], start_time: '09:00', end_time: '09:50', location: 'Dunn 101', start_date: '2027-01-19', end_date: '2027-05-14', meeting_type: null })
  })

  it('stores no days or times for an online / incomplete meeting (matches the DB pair checks)', () => {
    expect(plannedMeetingToRow({ days: '', startTime: '', endTime: '', location: '' })).toMatchObject({ day_numbers: [], start_time: null, end_time: null, location: null })
    expect(plannedMeetingToRow({ days: '1', startTime: '10:00', endTime: '09:00' })).toMatchObject({ day_numbers: [], start_time: null })
    expect(plannedMeetingToRow({ days: '17x', startTime: '09:00', endTime: '10:00' }).day_numbers).toEqual([1])
  })

  it('course rows: trimmed, upper-case code, numeric or null credits', () => {
    expect(plannedCourseToRow({ courseCode: ' cs445 ', title: ' Data Structures ', credits: '3' }, 4))
      .toEqual({ semester_id: 4, course_code: 'CS445', title: 'Data Structures', credits: 3 })
    expect(plannedCourseToRow({ courseCode: 'CS445', title: 'x', credits: null }, 4).credits).toBeNull()
    expect(plannedCourseToRow({ courseCode: 'CS445', title: 'x', credits: 'abc' }, 4).credits).toBeNull()
  })
})

describe('semesters and terms', () => {
  it('semesterFromRow', () => {
    expect(semesterFromRow({ id: 3, name: 'Spring 2027', term_code: '202720', season: 'Spring', year: 2027 }))
      .toEqual({ id: 3, name: 'Spring 2027', termCode: '202720', season: 'Spring', year: 2027 })
    // Legacy semester: no term, so season and year are null.
    expect(semesterFromRow({ id: 3, name: 'Fall' })).toEqual({ id: 3, name: 'Fall', termCode: null, season: null, year: null })
    expect(semesterFromRow({ id: 4, name: 'Fall 2026', season: 'Fall', year: '2026' }).year).toBe(2026)
    expect(semesterFromRow({ name: 'x' })).toBeNull()
  })

  it('termLabel derives the season from the typical start month', () => {
    expect(termLabel('2027-01-19')).toBe('Spring 2027')
    expect(termLabel('2027-05-31')).toBe('Spring 2027')
    expect(termLabel('2027-06-07')).toBe('Summer 2027')
    expect(termLabel('2026-08-24')).toBe('Fall 2026')
    expect(termLabel(null)).toBeNull()
    expect(termLabel('Jan 2027')).toBeNull()
  })

  it('catalogTermsFromRows labels terms, keeps their dates and falls back to the code', () => {
    expect(catalogTermsFromRows([
      { term_code: '202720', typical_start: '2027-01-19', first_start: '2027-01-11', last_end: '2027-05-14', sections: 165 },
      { term_code: '202810', typical_start: null, sections: '2' },
      { nope: true },
    ])).toEqual([
      { termCode: '202720', label: 'Spring 2027', sections: 165, firstStart: '2027-01-11', lastEnd: '2027-05-14' },
      { termCode: '202810', label: 'Term 202810', sections: 2, firstStart: null, lastEnd: null },
    ])
    expect(catalogTermsFromRows(null)).toEqual([])
  })
})

describe('catalog search results', () => {
  const rows = [{
    id: 1, course_code: 'CS155', title: 'Programming',
    course_sections: [
      { id: 21, crn: '20002', section: 'BX2', credit_hours: 3, section_meetings: [sectionMeeting({ id: 3 })] },
      { id: 20, crn: '20001', section: '758', credit_hours: 3, section_meetings: [] },
    ],
  }, { id: 2, course_code: 'CS999', title: 'Empty', course_sections: [] }]

  it('groups sections under each course, sorted by section, with mapped meetings', () => {
    const results = catalogResultsFromRows(rows)
    expect(results).toHaveLength(1)
    expect(results[0].sections.map(s => s.section)).toEqual(['758', 'BX2'])
    expect(results[0].sections[1].meetings[0]).toMatchObject({ days: '4', startTime: '09:30' })
    expect(catalogResultsFromRows(undefined)).toEqual([])
  })

  it('courseFromCatalogSection builds a course for conflict checks', () => {
    const [course] = catalogResultsFromRows(rows)
    const candidate = courseFromCatalogSection(course, course.sections[1], 3)
    expect(candidate).toMatchObject({ courseCode: 'CS155', semester: 3, crn: '20002', sectionId: 21 })
    const existing = plannedCourseFromRow({ id: 5, semester_id: 3, course_code: 'MA223', title: 'x', planned_meetings: [{ id: 9, day_numbers: [4], start_time: '10:00:00', end_time: '11:00:00' }] })
    expect(findConflicts([existing, candidate])).toHaveLength(1)
  })
})

describe('mapPlanError', () => {
  it('names the duplicate that was hit', () => {
    expect(mapPlanError({ code: '23505', message: 'duplicate key value violates unique constraint "semesters_user_name_key"' })).toBe('You already have this semester')
    expect(mapPlanError({ code: '23505', message: 'duplicate key value violates unique constraint "semesters_user_term_key"' })).toBe('You already have this semester')
    expect(mapPlanError({ code: '23514', message: 'new row violates check constraint "semesters_name_matches_term"' })).toBe('Pick a season and year for this semester')
    expect(mapPlanError({ code: '23505', message: 'duplicate key value violates unique constraint "planned_courses_semester_code_key"' })).toBe('This course is already in this semester')
  })

  it('maps check violations, sessions and network failures', () => {
    expect(mapPlanError({ code: '23514', message: 'violates check constraint "planned_courses_code_format"' })).toMatch(/AA999/)
    expect(mapPlanError({ code: '42501', message: 'new row violates row-level security policy' })).toMatch(/session ended/)
    expect(mapPlanError(new TypeError('Failed to fetch'))).toBe(PLAN_NETWORK_ERROR)
  })

  it('returns null for no error and a generic message otherwise (never raw SQL)', () => {
    expect(mapPlanError(null)).toBeNull()
    expect(mapPlanError({ code: 'XX000', message: 'internal relation pg_whatever' })).toBe(PLAN_GENERIC_ERROR)
  })
})

describe('sanitizeSearchQuery', () => {
  it('keeps letters, digits, spaces and dashes', () => {
    expect(sanitizeSearchQuery('  CS 155 ')).toBe('CS 155')
    expect(sanitizeSearchQuery('Pre-Calculus')).toBe('Pre-Calculus')
  })

  it('strips characters that would change a PostgREST filter', () => {
    expect(sanitizeSearchQuery('data,title.eq.x)')).toBe('data title eq x')
    expect(sanitizeSearchQuery('100%_*')).toBe('100')
    expect(sanitizeSearchQuery('a'.repeat(80))).toHaveLength(50)
    expect(sanitizeSearchQuery(null)).toBe('')
  })
})
