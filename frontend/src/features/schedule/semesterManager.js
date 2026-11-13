import { getSemesterSpan } from './calendarLayout'
import { parseISODate } from './courseModel'

/*
 * Semester-level planning rules. Pure functions so the forms, catalog search and tests share them.
 *
 * A semester is { id, name, termCode, season, year } (mappers.js semesterFromRow). New semesters always
 * have a season + year and are named "<Season> <year>". Older "legacy" ones may only have a name
 * ("My plan", or "fall 2026 (draft)" left over when a student had two for the same term); their
 * season/year are null, and semesterTerm() falls back to parsing the name.
 * The page adds termStart / termEnd (ISO dates) from the linked catalog term with withTermDates().
 */
export const SEMESTER_SEASONS = ['Spring', 'Summer', 'Fall']

export const semesterName = (season, year) => `${season} ${year}`
// Credit-hour limits per semester (REQ-4) are in creditLoad.js.

const SEASONS = { spring: 'Spring', summer: 'Summer', fall: 'Fall', autumn: 'Fall' }

/**
 * "Fall 2026" -> { season: 'Fall', year: 2026 }; null when the name has no season + year
 * (e.g. "My plan"). Case and extra words around it don't matter ("fall 2026 (draft)").
 */
export function parseSemesterName(name) {
  const match = /\b(spring|summer|fall|autumn)\s+(\d{4})\b/i.exec(typeof name === 'string' ? name : '')
  return match ? { season: SEASONS[match[1].toLowerCase()], year: Number(match[2]) } : null
}

/**
 * Whether a catalog term ({ label: "Spring 2027" }) belongs to a semester with this name. Linking a
 * Fall semester to the Spring term would put Jan–May sections in Fall. When either side has no
 * season + year (a custom semester name, or a term without dates) there is nothing to compare, so it matches.
 */
export function termMatchesSemester(term, semesterName) {
  const semester = parseSemesterName(semesterName)
  const termSeason = parseSemesterName(term?.label)
  if (!semester || !termSeason) return true
  return semester.season === termSeason.season && semester.year === termSeason.year
}

/**
 * Warning shown before deleting a semester. Its planned classes are deleted with it (the database
 * cascades the delete), so the count is spelled out when there are any.
 */
export function deleteSemesterMessage(semesterName, classCount = 0) {
  const what = classCount > 0
    ? `${semesterName} and its ${classCount} planned ${classCount === 1 ? 'class' : 'classes'} will be deleted.`
    : `${semesterName} will be deleted.`
  return `${what} This can't be undone.`
}

// Month span of each season, matching how catalog terms are labelled (features/schedule/mappers.js
// termLabel: Jan–May Spring, Jun–Jul Summer, Aug–Dec Fall). Together they cover the whole year.
const SEASON_MONTHS = { Spring: [0, 4], Summer: [5, 6], Fall: [7, 11] }
const endOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)
const isISODate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

/** { season, year } of a semester: its columns, else parsed from its name (legacy rows); null if neither. */
export function semesterTerm(semester) {
  if (SEMESTER_SEASONS.includes(semester?.season) && Number.isInteger(semester?.year)) {
    return { season: semester.season, year: semester.year }
  }
  return parseSemesterName(semester?.name)
}

const seasonOfDate = (date) => {
  const month = date.getMonth()
  return SEMESTER_SEASONS.find(season => month <= SEASON_MONTHS[season][1])
}

const followingTerm = ({ season, year }) => {
  const index = SEMESTER_SEASONS.indexOf(season)
  return index === SEMESTER_SEASONS.length - 1
    ? { season: SEMESTER_SEASONS[0], year: year + 1 }
    : { season: SEMESTER_SEASONS[index + 1], year }
}

/** Years offered when adding a semester: last year through three years ahead. */
export function semesterYearOptions(today) {
  const year = today.getFullYear()
  return [year - 1, year, year + 1, year + 2, year + 3]
}

/** True when a semester other than `exceptId` already covers this season + year. */
export function hasSemesterForTerm(semesters, season, year, exceptId = null) {
  return (Array.isArray(semesters) ? semesters : []).some((semester) => {
    if (semester.id === exceptId) return false
    const term = semesterTerm(semester)
    return term?.season === season && term?.year === year
  })
}

/**
 * The semester to suggest in Add semester: the first term after today's season that the student doesn't
 * have yet ("Spring 2027" on 2026-12-02), up to the last year offered. When all are taken, the next term.
 */
export function suggestNextSemester(semesters, today) {
  const lastYear = semesterYearOptions(today).at(-1)
  const next = followingTerm({ season: seasonOfDate(today), year: today.getFullYear() })
  for (let term = next; term.year <= lastYear; term = followingTerm(term)) {
    if (!hasSemesterForTerm(semesters, term.season, term.year)) return term
  }
  return next
}

/**
 * The catalog term for a season + year, matched by its label ("Fall 2027"), or null. Labels come from a
 * term's most common start date, so two terms can share one (a summer term starting May 31 is labelled
 * Spring); the one with the most sections wins. Terms without dates ("Term 202810") never match.
 */
export function findCatalogTerm(terms, season, year) {
  return (Array.isArray(terms) ? terms : [])
    .filter((term) => {
      const parsed = parseSemesterName(term?.label)
      return parsed?.season === season && parsed?.year === year
    })
    .reduce((best, term) => (!best || term.sections > best.sections ? term : best), null)
}

/**
 * Copies each linked catalog term's real dates onto its semesters as termStart / termEnd. Only when the term
 * matches the semester's season + year: a Fall semester linked to Spring's term by mistake (possible before
 * terms were checked) must not take Spring's dates, or it would cover January–May on the calendar.
 */
export function withTermDates(semesters, terms) {
  const byCode = new Map((Array.isArray(terms) ? terms : []).map(term => [term.termCode, term]))
  return (Array.isArray(semesters) ? semesters : []).map((semester) => {
    const term = semester.termCode ? byCode.get(semester.termCode) : null
    return isISODate(term?.firstStart) && isISODate(term?.lastEnd) && termMatchesSemester(term, semester.name)
      ? { ...semester, termStart: term.firstStart, termEnd: term.lastEnd }
      : semester
  })
}

const termRange = semester => (isISODate(semester?.termStart) && isISODate(semester?.termEnd)
  ? { start: parseISODate(semester.termStart), end: endOfDay(parseISODate(semester.termEnd)) }
  : null)

const seasonRange = ({ season, year }) => {
  const [firstMonth, lastMonth] = SEASON_MONTHS[season]
  return { start: new Date(year, firstMonth, 1), end: endOfDay(new Date(year, lastMonth + 1, 0)) }
}

const union = (first, second) => {
  if (!first) return second
  if (!second) return first
  return { start: first.start < second.start ? first.start : second.start, end: first.end > second.end ? first.end : second.end }
}

/**
 * The dates a semester covers on the calendar, { start, end } (end is the last moment of its last day), or null.
 * The union of whatever is known:
 *   - its season's months ("Fall 2026" -> Aug 1 – Dec 31, 2026). Seasons cover the whole year with no gaps, so
 *     scrolling from Fall into Spring switches semesters at New Year, not on the first day of Spring classes.
 *   - its linked catalog term's real dates (only set when the term matches, see withTermDates)
 *   - its own classes' first and last meeting dates (`semesterCourses`; open-ended classes are left out).
 * Including the classes matters: picking a semester jumps the calendar to its first class, and if that date
 * were outside the range, the scroll-based switch (findSemesterForRange) would immediately switch to another
 * semester. That happened to a Fall semester holding Spring sections from a wrong term link.
 */
export function semesterDateRange(semester, semesterCourses = []) {
  const term = semesterTerm(semester)
  const span = getSemesterSpan(semesterCourses)
  const classes = span?.lastDate ? { start: span.firstDate, end: endOfDay(span.lastDate) } : null
  return union(union(term ? seasonRange(term) : null, termRange(semester)), classes)
}

/**
 * The semester a class's dates belong in (other than `exceptId`), or null: the one whose season (stretched to
 * its catalog term) contains the class's start date, or its end date when it has no start. Only semesters
 * with a term count; seasons cover the whole year, so at most one semester per term matches.
 */
export function findSemesterForDates({ startDate, endDate } = {}, semesters = [], exceptId = null) {
  const date = isISODate(startDate) ? startDate : isISODate(endDate) ? endDate : null
  if (!date) return null
  const day = parseISODate(date)
  return (Array.isArray(semesters) ? semesters : []).find((semester) => {
    if (semester.id === exceptId || !semesterTerm(semester)) return false
    const range = semesterDateRange(semester)
    return day >= range.start && day <= range.end
  }) ?? null
}

/**
 * Where a manually entered class is saved, from its optional dates ("YYYY-MM-DD" or empty):
 *   { semester, moved, unmatched }
 *   home      The semester it would go in otherwise (the selected one, or its own when editing).
 *   moved     true when its dates fall in another of the student's semesters: it goes there instead.
 *   unmatched true when it has dates, they aren't in `home`, and no other semester holds them either (e.g. a
 *             Summer class with no Summer semester): it stays in `home`.
 * A class without dates, or a `home` without a term to compare with, always stays in `home`.
 */
export function semesterForClass(dates = {}, semesters = [], home = null) {
  const stay = { semester: home, moved: false, unmatched: false }
  const date = isISODate(dates?.startDate) ? dates.startDate : isISODate(dates?.endDate) ? dates.endDate : null
  if (!date || !home) return stay
  const homeRange = semesterTerm(home) ? semesterDateRange(home) : null
  const day = parseISODate(date)
  if (homeRange && day >= homeRange.start && day <= homeRange.end) return stay
  const other = findSemesterForDates(dates, semesters, home.id)
  if (other) return { semester: other, moved: true, unmatched: false }
  return { ...stay, unmatched: Boolean(homeRange) }
}

/**
 * The semester to switch to after the calendar was scrolled to `start`–`end` (the visible days), or null
 * to keep the selected one. Switches only once no visible day is in the selected semester (a week
 * spanning Dec/Jan keeps Fall), and then to the semester covering the middle of the visible days.
 * Never switches away from a semester without a date range, or to one.
 */
export function findSemesterForRange(semesters, courses, selectedId, start, end) {
  const rangeOf = semester => semesterDateRange(semester, courses.filter(course => course.semester === semester.id))
  const selected = semesters.find(semester => semester.id === selectedId)
  const selectedRange = selected ? rangeOf(selected) : null
  if (!selectedRange || (start <= selectedRange.end && endOfDay(end) >= selectedRange.start)) return null

  const middle = new Date((start.getTime() + endOfDay(end).getTime()) / 2)
  const match = semesters.find((semester) => {
    if (semester.id === selectedId) return false
    const range = rangeOf(semester)
    return range !== null && middle >= range.start && middle <= range.end
  })
  return match?.id ?? null
}

// Semesters that have a date range, oldest first: [{ semester, range, courses }].
function datedSemesters(semesters, courses) {
  return semesters
    .map((semester) => {
      const own = courses.filter(course => course.semester === semester.id)
      return { semester, courses: own, range: semesterDateRange(semester, own) }
    })
    .filter(entry => entry.range !== null)
    .sort((a, b) => a.range.start - b.range.start)
}

/**
 * Semesters in date order (for the menu): those with a date range by start date, then the rest
 * (legacy semesters with no term and no dated classes) in their original (creation) order.
 */
export function orderSemesters(semesters = [], courses = []) {
  const dated = datedSemesters(semesters, courses).map(entry => entry.semester)
  const datedIds = new Set(dated.map(semester => semester.id))
  return [...dated, ...semesters.filter(semester => !datedIds.has(semester.id))]
}

/**
 * The semester to show when none was chosen (or the chosen one is gone): the one covering today, else
 * the soonest upcoming one, else the one that ended last, else the newest undated one. Null when empty.
 */
export function pickDefaultSemester(semesters = [], courses = [], today = new Date()) {
  const dated = datedSemesters(semesters, courses)
  const covering = dated.find(entry => entry.range.start <= today && today <= entry.range.end)
  const upcoming = dated.find(entry => entry.range.start > today)
  const latestPast = dated.reduce((latest, entry) => (!latest || entry.range.end > latest.range.end ? entry : latest), null)
  return (covering ?? upcoming ?? latestPast)?.semester.id ?? semesters.at(-1)?.id ?? null
}

/**
 * The semesters just before and after the selected one in date order: { previous, next } (null at
 * either end). Semesters without a date range have no place in the order, so they get neither.
 */
export function getAdjacentSemesters(semesters, courses, selectedId) {
  const ordered = datedSemesters(semesters, courses)
  const index = ordered.findIndex(entry => entry.semester.id === selectedId)
  if (index < 0) return { previous: null, next: null }
  return { previous: ordered[index - 1]?.semester ?? null, next: ordered[index + 1]?.semester ?? null }
}

/**
 * The soonest semester starting after today that already has classes, for an "upcoming semester" link:
 * { semester, classCount, firstClassDate } (firstClassDate null when none of its classes has a date).
 * Null when there is none, or when it is the semester being viewed.
 */
export function findUpcomingSemester(semesters, courses, today, selectedId) {
  const todayEnd = endOfDay(today)
  const upcoming = datedSemesters(semesters, courses)
    .find(entry => entry.range.start > todayEnd && entry.courses.length > 0)
  if (!upcoming || upcoming.semester.id === selectedId) return null
  return {
    semester: upcoming.semester,
    classCount: upcoming.courses.length,
    firstClassDate: getSemesterSpan(upcoming.courses)?.firstDate ?? null,
  }
}
