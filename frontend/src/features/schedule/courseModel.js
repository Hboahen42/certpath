import { timeToMinutes } from '../../lib/time'

/*
 * Frontend course model. Matches the shape of the SEMO catalog: a course (section) has a list of
 * meetings, and each meeting has its own days, times, location and date range.
 *
 *   course  = { id, courseCode, title, credits, semester, sectionId, crn, meetings: [meeting] }
 *   meeting = { id, days, startTime, endTime, location, startDate, endDate, type }
 *
 *   days       String of weekday digits, Sunday = 0 ("135" = Mon, Wed, Fri). "" when there's no set day.
 *   startTime  24-hour "HH:MM", or null for TBA / online meetings.
 *   startDate  ISO "YYYY-MM-DD", or null when open-ended.
 *
 * A meeting with no days or no valid time range is "unscheduled" (online / TBA): it is never placed on the
 * calendar grid and never conflicts. It is only shown when the course has no scheduled meeting at all
 * (see getDisplayMeetings). A course may have zero meetings.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const isISODate = (value) => typeof value === 'string' && ISO_DATE.test(value)
const isValidDate = (value) => value instanceof Date && !Number.isNaN(value.getTime())

/**
 * Local calendar date as "YYYY-MM-DD".
 * Deliberately not toISOString(), which converts to UTC and returns tomorrow's date on US evenings.
 */
export function toISODate(date) {
  if (!isValidDate(date)) return null
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Unique weekday numbers (0–6) a meeting is on. Ignores anything that isn't a 0–6 digit. */
export function getMeetingDays(meeting) {
  if (typeof meeting?.days !== 'string') return []
  return [...new Set(meeting.days.split('').filter(char => /^[0-6]$/.test(char)).map(Number))]
}

/** { start, end } in minutes after midnight, or null when the time is missing or not a positive duration. */
export function getMeetingRange(meeting) {
  const start = timeToMinutes(meeting?.startTime)
  const end = timeToMinutes(meeting?.endTime)
  if (start === null || end === null || end <= start) return null
  return { start, end }
}

/** True when the meeting has at least one day and a valid time range, so it belongs on the grid. */
export function isScheduledMeeting(meeting) {
  return getMeetingDays(meeting).length > 0 && getMeetingRange(meeting) !== null
}

/** True when two date ranges share at least one day. A missing bound means open-ended. */
export function dateRangesOverlap(first, second) {
  const firstStart = first?.startDate ?? '0000-01-01'
  const firstEnd = first?.endDate ?? '9999-12-31'
  const secondStart = second?.startDate ?? '0000-01-01'
  const secondEnd = second?.endDate ?? '9999-12-31'
  return firstStart <= secondEnd && secondStart <= firstEnd
}

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]

/**
 * Weekdays (0–6) that actually occur between two ISO dates, inclusive. Missing bounds are open-ended,
 * so every weekday occurs. A reversed range has none.
 * Used to check that two meetings' shared weekday really falls inside their common date range.
 */
export function weekdaysInDateRange(startDate, endDate) {
  if (!isISODate(startDate) || !isISODate(endDate)) return ALL_WEEKDAYS
  if (startDate > endDate) return []

  const days = new Set()
  const [year, month, day] = startDate.split('-').map(Number)
  const cursor = new Date(year, month - 1, day)
  for (let i = 0; i < 7 && toISODate(cursor) <= endDate; i += 1) {
    days.add(cursor.getDay())
    cursor.setDate(cursor.getDate() + 1)
  }
  return ALL_WEEKDAYS.filter(weekday => days.has(weekday))
}

/** The overlap of two meetings' date ranges as { startDate, endDate } (null = open-ended). */
export function intersectDateRanges(first, second) {
  const starts = [first?.startDate, second?.startDate].filter(isISODate).sort()
  const ends = [first?.endDate, second?.endDate].filter(isISODate).sort()
  return { startDate: starts.at(-1) ?? null, endDate: ends[0] ?? null }
}

/** True when a scheduled meeting takes place on the given calendar date (weekday and date range). */
export function isMeetingOnDate(meeting, date) {
  if (!isValidDate(date) || !isScheduledMeeting(meeting)) return false
  if (!getMeetingDays(meeting).includes(date.getDay())) return false

  const day = toISODate(date)
  if (meeting.startDate && day < meeting.startDate) return false
  if (meeting.endDate && day > meeting.endDate) return false
  return true
}

/** True when at least one of the course's meetings has a set day and time. */
export function hasScheduledMeeting(course) {
  return (Array.isArray(course?.meetings) ? course.meetings : []).some(isScheduledMeeting)
}

/**
 * The meetings to show a student. Most SEMO sections are "flex" (offered in person and online): the
 * catalog lists the classroom meeting plus a "TBA" / "WEB" meeting with no days. When a course has any
 * scheduled meeting, its no-set-time meetings are left out, so a flex section shows only its class time.
 * A course with no scheduled meeting (fully online / TBA) keeps all its meetings.
 * Display rule only: the catalog and saved plans keep every meeting.
 */
export function getDisplayMeetings(course) {
  const meetings = Array.isArray(course?.meetings) ? course.meetings : []
  return hasScheduledMeeting(course) ? meetings.filter(isScheduledMeeting) : meetings
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/**
 * "135" -> "Monday, Wednesday, Friday" (Monday-first order); with { short: true } -> "Mon, Wed, Fri".
 * "" when the meeting has no days.
 */
export function formatMeetingDays(meeting, { short = false } = {}) {
  const mondayFirst = (day) => (day + 6) % 7
  return getMeetingDays(meeting)
    .sort((x, y) => mondayFirst(x) - mondayFirst(y))
    .map(day => (short ? DAY_NAMES[day].slice(0, 3) : DAY_NAMES[day]))
    .join(', ')
}

/** "YYYY-MM-DD" -> local midnight of that day (not `new Date(value)`, which is UTC midnight). */
export const parseISODate = (value) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

const formatShortDate = (value, withYear) => parseISODate(value).toLocaleDateString('en-US', {
  month: 'short',
  day: 'numeric',
  ...(withYear ? { year: 'numeric' } : {}),
})

/**
 * Human date range for a meeting: "Jan 19 – May 14, 2027", "Aug 24, 2026 – Jan 8, 2027",
 * "From Jan 19, 2027", "Until May 14, 2027", or null when the meeting has no dates.
 */
export function formatMeetingDates(meeting) {
  const start = isISODate(meeting?.startDate) ? meeting.startDate : null
  const end = isISODate(meeting?.endDate) ? meeting.endDate : null

  if (start && end) {
    const sameYear = start.slice(0, 4) === end.slice(0, 4)
    return `${formatShortDate(start, !sameYear)} – ${formatShortDate(end, true)}`
  }
  if (start) return `From ${formatShortDate(start, true)}`
  if (end) return `Until ${formatShortDate(end, true)}`
  return null
}

const orNull = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)

function normalizeMeeting(meeting, index, courseId) {
  return {
    id: meeting?.id ?? `${courseId}-m${index + 1}`,
    days: getMeetingDays(meeting).join(''),
    startTime: timeToMinutes(meeting?.startTime) === null ? null : meeting.startTime,
    endTime: timeToMinutes(meeting?.endTime) === null ? null : meeting.endTime,
    location: orNull(meeting?.location),
    startDate: isISODate(meeting?.startDate) ? meeting.startDate : null,
    endDate: isISODate(meeting?.endDate) ? meeting.endDate : null,
    type: orNull(meeting?.type),
    instructor: orNull(meeting?.instructor),
  }
}

/**
 * Returns a course in the meetings shape.
 * Also accepts the older flat shape ({ days, startTime, endTime, location } on the course itself)
 * and converts it into a single meeting, so older call sites or saved state keep working.
 * Invalid times or dates on a meeting become null (the meeting then shows as "no set time").
 */
export function normalizeCourse(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError('normalizeCourse expects a course object')
  }

  const { days, startTime, endTime, location, meetings, ...rest } = raw
  const hasLegacyMeeting = [days, startTime, endTime, location].some(value => value != null && value !== '')
  const rawMeetings = Array.isArray(meetings)
    ? meetings
    : hasLegacyMeeting ? [{ days, startTime, endTime, location }] : []

  return {
    ...rest,
    sectionId: rest.sectionId ?? null,
    crn: rest.crn ?? null,
    meetings: rawMeetings.map((meeting, index) => normalizeMeeting(meeting, index, rest.id)),
  }
}

/*
 * SAMPLE DATA for development. Not official university data.
 * CS101's meeting pattern mirrors the shape of a real SEMO Spring 2027 section (a Thursday lecture plus an
 * online component) so the calendar can be exercised with date ranges and TBA meetings. The Fall 2026
 * date range on CS445/MA223 is invented.
 */
export const MOCK_SEMESTERS = [
  { id: 'fall2026', name: 'Fall 2026' },
  { id: 'spring2027', name: 'Spring 2027' },
]

export const MOCK_COURSES = [
  {
    id: 1,
    courseCode: 'CS445',
    title: 'Data Structures',
    semester: 'fall2026',
    credits: 3,
    meetings: [
      { id: '1-m1', days: '135', startTime: '09:00', endTime: '10:00', location: 'Dunn 101', startDate: '2026-08-24', endDate: '2026-12-11', type: 'Lecture' },
    ],
  },
  {
    id: 2,
    courseCode: 'MA223',
    title: 'Linear Algebra',
    semester: 'fall2026',
    credits: 3,
    meetings: [
      { id: '2-m1', days: '24', startTime: '10:30', endTime: '11:45', location: 'Kelly 205', startDate: '2026-08-24', endDate: '2026-12-11', type: 'Lecture' },
    ],
  },
  {
    id: 3,
    courseCode: 'CS101',
    title: 'Intro to Computer Program & AI',
    semester: 'spring2027',
    credits: 3,
    meetings: [
      { id: '3-m1', days: '4', startTime: '09:30', endTime: '10:45', location: 'Dempster Hall 026', startDate: '2027-01-19', endDate: '2027-05-14', type: 'Lecture' },
      { id: '3-m2', days: '', startTime: null, endTime: null, location: 'WEB', startDate: '2027-01-19', endDate: '2027-05-14', type: 'Lecture' },
    ],
  },
].map(normalizeCourse)

/** "CS480" -> "CS 480" (how codes are printed on SEMO's schedule). Anything else is returned trimmed. */
export function formatCourseCode(code) {
  const value = typeof code === 'string' ? code.trim() : ''
  const match = /^([A-Za-z]{2,4})\s*(\d{3,4}[A-Za-z]?)$/.exec(value)
  return match ? `${match[1].toUpperCase()} ${match[2].toUpperCase()}` : value
}

/** Short label for a course: "CS 480-FX2" for a catalog section, "CS 480" otherwise. */
export function courseLabel(course) {
  const code = formatCourseCode(course?.courseCode)
  const section = typeof course?.section === 'string' ? course.section.trim() : ''
  return section ? `${code}-${section}` : code
}

/**
 * Instructor names from a course's meetings, de-duplicated, with Banner's "(P)" (primary) marker removed:
 * "James L Caldwell (P)" -> "James L Caldwell".
 */
export function getInstructors(course) {
  const names = (course?.meetings ?? [])
    .map(meeting => (typeof meeting?.instructor === 'string' ? meeting.instructor.replace(/\s*\(P\)\s*$/i, '').trim() : ''))
    .filter(name => name && !/^(tba|staff)$/i.test(name))
  return [...new Set(names)]
}
