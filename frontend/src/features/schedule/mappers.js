import { normalizeCourse } from './courseModel'

/*
 * Database rows <-> the app's course shape (see courseModel.js).
 *
 *   DB    planned_courses + planned_meetings (manual courses) or course_sections.section_meetings (catalog)
 *         day_numbers [1, 3] (Sunday = 0), times "09:30:00", dates "2027-01-19"
 *   App   { id, courseCode, title, credits, semester, sectionId, crn, section, meetings: [
 *           { id, days: "13", startTime: "09:30", endTime: "10:45", location, startDate, endDate, type } ] }
 *
 * Catalog courses never copy meetings into planned_meetings; their meetings come from the section.
 */

const isWeekday = (value) => Number.isInteger(value) && value >= 0 && value <= 6
const hhmm = (time) => (typeof time === 'string' && /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : null)
const orNull = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const toNumberOrNull = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/**
 * SEMO lists some online sections as "12:00 am - 11:59 pm" every day, meaning "any time". Shown as a
 * real block it would fill the whole week and conflict with everything, so it's treated as no set time.
 */
export function isAnytimeMeeting(row) {
  return hhmm(row?.start_time) === '00:00' && hhmm(row?.end_time) === '23:59'
}

/** One planned_meetings or section_meetings row -> app meeting. */
export function meetingFromRow(row, fallbackId) {
  const anytime = isAnytimeMeeting(row)
  const days = Array.isArray(row?.day_numbers)
    ? [...new Set(row.day_numbers.map(Number).filter(isWeekday))].sort((a, b) => a - b).join('')
    : ''
  return {
    id: row?.id != null ? `m${row.id}` : fallbackId,
    days: anytime ? '' : days,
    startTime: anytime ? null : hhmm(row?.start_time),
    endTime: anytime ? null : hhmm(row?.end_time),
    location: orNull(row?.location),
    startDate: orNull(row?.start_date),
    endDate: orNull(row?.end_date),
    type: orNull(row?.meeting_type),
    instructor: orNull(row?.instructor),
  }
}

/**
 * planned_courses row (with planned_meetings and course_sections embedded) -> app course.
 * Returns null for rows without an id or course code, so one bad row doesn't break the calendar.
 */
export function plannedCourseFromRow(row) {
  if (!row || row.id == null || typeof row.course_code !== 'string') return null
  const section = row.course_sections && !Array.isArray(row.course_sections) ? row.course_sections : null
  const meetingRows = section
    ? [...(section.section_meetings ?? [])].sort((a, b) => (a.meeting_order ?? 0) - (b.meeting_order ?? 0))
    : [...(row.planned_meetings ?? [])].sort((a, b) => (a.id ?? 0) - (b.id ?? 0))

  return normalizeCourse({
    id: row.id,
    courseCode: row.course_code,
    title: row.title ?? '',
    credits: toNumberOrNull(row.credits ?? section?.credit_hours),
    semester: row.semester_id,
    status: row.status ?? 'planned',
    sectionId: row.section_id ?? null,
    crn: section?.crn ?? null,
    section: section?.section ?? null,
    meetings: meetingRows.map((meeting, index) => meetingFromRow(meeting, `${row.id}-m${index + 1}`)),
  })
}

/** App meeting -> planned_meetings insert (manual courses only). Unscheduled meetings store no days/times. */
export function plannedMeetingToRow(meeting) {
  const days = [...new Set(String(meeting?.days ?? '').split('').filter(char => /^[0-6]$/.test(char)).map(Number))]
    .sort((a, b) => a - b)
  const startTime = hhmm(meeting?.startTime)
  const endTime = hhmm(meeting?.endTime)
  const scheduled = days.length > 0 && startTime && endTime && startTime < endTime
  return {
    day_numbers: scheduled ? days : [],
    start_time: scheduled ? startTime : null,
    end_time: scheduled ? endTime : null,
    location: orNull(meeting?.location),
    start_date: orNull(meeting?.startDate),
    end_date: orNull(meeting?.endDate),
    meeting_type: orNull(meeting?.type),
  }
}

/** App course (from the Add class form) -> planned_courses insert. */
export function plannedCourseToRow(course, semesterId) {
  return {
    semester_id: semesterId,
    course_code: String(course.courseCode ?? '').trim().toUpperCase(),
    title: String(course.title ?? '').trim(),
    credits: toNumberOrNull(course.credits),
  }
}

/** semesters row -> { id, name, termCode, season, year }. */
export function semesterFromRow(row) {
  if (!row || row.id == null || typeof row.name !== 'string') return null
  return {
    id: row.id,
    name: row.name,
    termCode: row.term_code ?? null,
    // Both set, or both null for a legacy semester whose name has no season + year (the database enforces the pair).
    season: row.season ?? null,
    year: row.year == null ? null : Number(row.year),
  }
}

const SEASONS = [
  { months: [1, 2, 3, 4, 5], name: 'Spring' },
  { months: [6, 7], name: 'Summer' },
  { months: [8, 9, 10, 11, 12], name: 'Fall' },
]

/** "2027-01-19" -> "Spring 2027". Season from the month (Jan–May Spring, Jun–Jul Summer, Aug–Dec Fall). */
export function termLabel(typicalStart) {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(typicalStart ?? '')
  if (!match) return null
  const month = Number(match[2])
  const season = SEASONS.find(entry => entry.months.includes(month))
  return season ? `${season.name} ${match[1]}` : null
}

/**
 * catalog_terms() rows -> [{ termCode, label, sections, firstStart, lastEnd }], newest first. Terms without
 * dates are labelled by code. firstStart / lastEnd: the term's earliest and latest class dates (ISO), or null.
 */
export function catalogTermsFromRows(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(row => typeof row?.term_code === 'string')
    .map(row => ({
      termCode: row.term_code,
      label: termLabel(row.typical_start) ?? `Term ${row.term_code}`,
      sections: Number(row.sections) || 0,
      firstStart: orNull(row.first_start),
      lastEnd: orNull(row.last_end),
    }))
}

/**
 * Catalog search rows (courses with course_sections + section_meetings embedded) -> results grouped by
 * course: [{ courseCode, title, sections: [{ sectionId, crn, section, credits, meetings }] }].
 */
export function catalogResultsFromRows(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(row => typeof row?.course_code === 'string' && Array.isArray(row.course_sections))
    .map(row => ({
      courseCode: row.course_code,
      title: row.title ?? '',
      sections: row.course_sections
        .filter(section => section?.id != null)
        .map(section => ({
          sectionId: section.id,
          crn: section.crn ?? null,
          section: section.section ?? null,
          credits: toNumberOrNull(section.credit_hours),
          meetings: [...(section.section_meetings ?? [])]
            .sort((a, b) => (a.meeting_order ?? 0) - (b.meeting_order ?? 0))
            .map((meeting, index) => meetingFromRow(meeting, `s${section.id}-m${index + 1}`)),
        }))
        .sort((a, b) => String(a.section).localeCompare(String(b.section), undefined, { numeric: true })),
    }))
    .filter(course => course.sections.length > 0)
}

/** A catalog section as an app course (for conflict checks before it's added). */
export function courseFromCatalogSection(course, section, semesterId) {
  return normalizeCourse({
    id: `catalog-${section.sectionId}`,
    courseCode: course.courseCode,
    title: course.title,
    credits: section.credits,
    semester: semesterId,
    sectionId: section.sectionId,
    crn: section.crn,
    section: section.section,
    meetings: section.meetings,
  })
}
