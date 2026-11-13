import { getMeetingDays, getMeetingRange, isMeetingOnDate, isScheduledMeeting, toISODate } from './courseModel'

/*
 * Pure calendar helpers used by CalendarGrid / Calendar: date math, which date a view should start
 * on, per-day event layout (lanes + conflicts), and where a semester sits in time.
 * Dates are local Date objects at midnight unless noted.
 */

export function addDays(date, amount) {
  const result = new Date(date)
  result.setDate(result.getDate() + amount)
  return result
}

export function startOfDay(date) {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  return result
}

/** The Sunday that starts the week containing `date`. */
export function startOfWeek(date) {
  const result = startOfDay(date)
  result.setDate(result.getDate() - result.getDay())
  return result
}

/** Whole days since the epoch for a local calendar date (DST-safe, for index math). */
export function dateOrdinal(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
}

/** Key used for date columns and data-calendar-day attributes: "2027-1-21" (no zero padding). */
export function formatDateKey(date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

/**
 * The first column to show when jumping to `date`:
 *   week  -> that week's Sunday
 *   5day  -> that week's Monday, unless the date is a weekend (then the date itself)
 *   3day  -> the date itself
 */
export function getViewAnchor(date, view) {
  const day = startOfDay(date)
  if (view === 'week') return startOfWeek(day)
  if (view === '5day') {
    const weekday = day.getDay()
    return weekday >= 1 && weekday <= 5 ? addDays(startOfWeek(day), 1) : day
  }
  return day
}

const monthDay = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/**
 * Toolbar label for the visible range: "Nov 15 – Nov 21" (or one date when start = end).
 * With { short: true } the repeated month is dropped: "Nov 15 – 21"; across months stays "Nov 30 – Dec 2".
 */
export function formatRangeLabel(start, end, { short = false } = {}) {
  if (formatDateKey(start) === formatDateKey(end)) return monthDay(start)
  const sameMonth = start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()
  return short && sameMonth
    ? `${monthDay(start)} – ${end.getDate()}`
    : `${monthDay(start)} – ${monthDay(end)}`
}

/** Earliest start (minutes after midnight) among { meeting } events held on any of `dates`, or null. */
export function getEarliestMeetingStart(meetingEvents, dates) {
  let earliest = null
  meetingEvents.forEach(({ meeting }) => {
    if (!dates.some(date => isMeetingOnDate(meeting, date))) return
    const { start } = getMeetingRange(meeting)
    if (earliest === null || start < earliest) earliest = start
  })
  return earliest
}

const overlaps = (first, second) => first.start < second.end && second.start < first.end

/**
 * Lays out one day's { course, meeting } events side by side; blocks never cover each other.
 *   - Events that overlap, directly or through a chain, form a cluster. The cluster's width is split
 *     into as many columns as it needs, and each event takes the first column that is free when it starts.
 *   - An event then stretches into the columns to its right while nothing there overlaps it, so a class
 *     that only overlaps at one end still uses as much width as it can.
 * Each result has `left` and `width` (percent of the day column).
 * `isConflicting` is true when the event overlaps an event of a DIFFERENT course (a course's own lecture
 * and lab never conflict). Back-to-back events (one ends as the next starts) don't overlap.
 */
export function layoutDayEvents(meetingEvents) {
  const events = meetingEvents
    .filter(({ meeting }) => isScheduledMeeting(meeting))
    .map(({ course, meeting }) => ({ course, meeting, ...getMeetingRange(meeting), isConflicting: false }))
    .sort((left, right) => left.start - right.start || right.end - left.end)

  for (let i = 0; i < events.length; i += 1) {
    for (let j = i + 1; j < events.length && events[j].start < events[i].end; j += 1) {
      if (events[i].course !== events[j].course) {
        events[i].isConflicting = true
        events[j].isConflicting = true
      }
    }
  }

  // Events are sorted by start, so a cluster ends when the next event starts after everything in it ended.
  const clusters = []
  let clusterEnd = -Infinity
  events.forEach(event => {
    if (event.start >= clusterEnd) clusters.push([])
    clusters.at(-1).push(event)
    clusterEnd = Math.max(clusterEnd, event.end)
  })

  return clusters.flatMap(cluster => {
    const columns = [] // columns[i] = events placed in column i
    const placed = cluster.map(event => {
      let column = columns.findIndex(members => members.every(member => !overlaps(member, event)))
      if (column === -1) {
        column = columns.length
        columns.push([])
      }
      columns[column].push(event)
      return { event, column }
    })

    const share = 100 / columns.length
    return placed.map(({ event, column }) => {
      let span = 1
      while (column + span < columns.length && columns[column + span].every(member => !overlaps(member, event))) {
        span += 1
      }
      return { ...event, left: column * share, width: span * share }
    })
  })
}

const parseISODate = (value) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

// First date on or after the meeting's start date that the meeting actually meets, or null.
function firstOccurrence(meeting) {
  const start = parseISODate(meeting.startDate)
  const days = getMeetingDays(meeting)
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(start, offset)
    if (meeting.endDate && toISODate(date) > meeting.endDate) return null
    if (days.includes(date.getDay())) return date
  }
  return null
}

/**
 * Where a semester's dated classes sit in time: { firstDate, lastDate }.
 *   firstDate  First date any dated, scheduled meeting actually meets.
 *   lastDate   Latest end date among those meetings, or null if one of them has no end date.
 * Meetings without a start date (e.g. typed in by hand) repeat every week, so they don't pin the
 * semester to any dates and are ignored here. Returns null when no scheduled meeting has a start date.
 */
export function getSemesterSpan(courses) {
  const meetings = (Array.isArray(courses) ? courses : [])
    .flatMap(course => (Array.isArray(course?.meetings) ? course.meetings : []))
    .filter(meeting => isScheduledMeeting(meeting) && meeting.startDate)
  if (meetings.length === 0) return null

  const firstDates = meetings.map(firstOccurrence).filter(Boolean)
  if (firstDates.length === 0) return null

  const firstDate = new Date(Math.min(...firstDates.map(date => date.getTime())))
  const lastDate = meetings.some(meeting => !meeting.endDate)
    ? null
    : parseISODate(meetings.map(meeting => meeting.endDate).sort().at(-1))
  return { firstDate, lastDate }
}

/**
 * Where the calendar should go when a semester is selected:
 *   { date: firstDate, isToday: false }  the semester's dated classes are all in the future or past
 *   { date: range.start, isToday: false } no dated classes, and today is outside the semester's `range`
 *                                        (e.g. an empty Spring 2027 picked in November: show January)
 *   { date: today, isToday: true }       otherwise: today is inside the semester, or nothing in it is
 *                                        dated (undated classes show every week, including this one)
 * `range` is the semester's { start, end } from semesterDateRange(), when known.
 */
export function getSemesterJumpTarget(courses, today, range = null) {
  const day = startOfDay(today)
  const span = getSemesterSpan(courses)
  if (!span) {
    if (range && (day < range.start || day > range.end)) return { date: startOfDay(range.start), isToday: false }
    return { date: day, isToday: true }
  }

  const started = day >= span.firstDate
  const notEnded = span.lastDate === null || day <= span.lastDate
  return started && notEnded ? { date: day, isToday: true } : { date: span.firstDate, isToday: false }
}
