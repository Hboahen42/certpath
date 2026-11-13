import { CONTEXT_LINES, POOL_LINES } from './greetingLines'
import { findConflicts, getNextClass } from '../schedule/scheduleStats'
import { isMeetingOnDate } from '../schedule/courseModel'

const LINES_BY_ID = new Map(
  [...Object.values(CONTEXT_LINES).flat(), ...POOL_LINES].map(line => [line.id, line])
)

/** Looks up a greeting line by id (e.g. one pinned in sessionStorage). Unknown ids -> null. */
export function findGreetingLine(id) {
  return LINES_BY_ID.get(id) ?? null
}

export const CLASS_SOON_MINUTES = 30
export const MAX_NAME_LENGTH = 24

// Live contexts change minute to minute, so they're recomputed on every render
// and temporarily replace the greeting that was pinned for the session.
export const LIVE_CONTEXTS = ['classSoon', 'conflict']

// Pinned contexts are checked once per session when the greeting is picked.
// First match wins.
export const PINNED_CONTEXT_PRIORITY = [
  'firstLogin',
  'emptySemester',
  'lateNight',
  'earlyMorning',
  'noClassesToday',
  'monday',
  'friday',
]

/**
 * Works out which greeting situations apply right now.
 * `courses` should be the selected semester's courses, in the meetings shape (see courseModel.js).
 * `ignoreConflicts`: the student hid conflict highlights on the calendar, so a conflict doesn't count.
 */
export function detectContexts({ now, courses = [], isFirstLogin = false, ignoreConflicts = false }) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('detectContexts requires a valid Date for `now`')
  }
  const list = Array.isArray(courses) ? courses : []
  const hour = now.getHours()
  const day = now.getDay()
  const next = getNextClass(list, now)

  return {
    classSoon: next && next.minutesUntil <= CLASS_SOON_MINUTES
      ? { course: next.course, minutes: next.minutesUntil }
      : null,
    conflict: !ignoreConflicts && findConflicts(list).length > 0,
    firstLogin: Boolean(isFirstLogin),
    emptySemester: list.length === 0,
    lateNight: hour >= 23 || hour < 4,
    earlyMorning: hour >= 5 && hour < 8,
    // Online-only courses don't put anything on today's calendar, so they don't count here.
    noClassesToday: list.length > 0 && !list.some(course => (
      (course?.meetings ?? []).some(meeting => isMeetingOnDate(meeting, now))
    )),
    monday: day === 1,
    friday: day === 5,
  }
}

// Random pick that skips `lastId`. Returns null when every candidate is `lastId`.
function pickFresh(candidates, lastId, random) {
  const fresh = candidates.filter(line => line.id !== lastId)
  if (fresh.length === 0) return null

  const roll = random()
  const index = Number.isFinite(roll)
    ? Math.min(fresh.length - 1, Math.max(0, Math.floor(roll * fresh.length)))
    : 0
  return fresh[index]
}

/**
 * Picks the greeting to pin for this session.
 * Uses the highest-priority active context. If that context's only line is the one
 * shown last time, it falls through to the next context and finally to the general
 * pool, so the student never sees the same greeting twice in a row.
 * `random` is injectable for tests.
 */
export function pickGreeting({ contexts = {}, lastId = null, random = Math.random }) {
  for (const key of PINNED_CONTEXT_PRIORITY) {
    if (!contexts[key]) continue
    const line = pickFresh(CONTEXT_LINES[key], lastId, random)
    if (line) return line
  }
  return pickFresh(POOL_LINES, lastId, random) ?? POOL_LINES[0]
}

/**
 * Returns a live-context line (class starting soon beats a conflict) or null.
 * Callers should keep the result for as long as the same context stays active,
 * otherwise a re-render can swap between that context's lines.
 */
export function pickLiveGreeting({ contexts = {}, random = Math.random }) {
  for (const key of LIVE_CONTEXTS) {
    if (contexts[key]) return pickFresh(CONTEXT_LINES[key], null, random)
  }
  return null
}

const formatMinutes = (minutes) => (minutes === 1 ? '1 minute' : `${minutes} minutes`)

/**
 * Turns a line into display text: { id, headline, subtitle }.
 *   name     First name or null. Without one, the nameless headline is used.
 *   course   Course code string, for {course}.
 *   minutes  Positive whole number, for {minutes}.
 * Returns null if the line needs a value that wasn't provided, so the caller can
 * fall back to another line instead of showing a half-filled template.
 * Output is plain text; render it as React text, never as HTML.
 */
export function fillTemplate(line, { name = null, course = null, minutes = null } = {}) {
  if (!line) return null

  const cleanName = typeof name === 'string' ? name.trim() : ''
  const headline = cleanName ? line.greeting.replaceAll('{name}', cleanName) : line.greetingAnon

  let subtitle = line.subtitle
  if (subtitle.includes('{course}')) {
    if (typeof course !== 'string' || !course.trim()) return null
    subtitle = subtitle.replaceAll('{course}', course.trim())
  }
  if (subtitle.includes('{minutes}')) {
    if (!Number.isInteger(minutes) || minutes <= 0) return null
    subtitle = subtitle.replaceAll('{minutes}', formatMinutes(minutes))
  }

  if (/\{\w+\}/.test(headline) || /\{\w+\}/.test(subtitle)) return null
  return { id: line.id, headline, subtitle }
}

const cleanNamePart = (value) => (
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
)

const capLength = (value) => [...value].slice(0, MAX_NAME_LENGTH).join('').trim()

/**
 * First name for the greeting and avatar, or null.
 * Checks the saved profile (onboarding) first, then the Supabase user's metadata: first_name (email
 * sign-up), given_name, then the first word of full_name / name (Google sets these).
 * Never derives a name from the email address.
 */
export function getFirstName(user, profile = null) {
  const profileName = cleanNamePart(profile?.firstName)
  if (profileName) return capLength(profileName)

  const meta = user?.user_metadata
  if (!meta || typeof meta !== 'object') return null

  const givenName = cleanNamePart(meta.given_name)

  const firstName = cleanNamePart(meta.first_name)
  if (firstName) return capLength(firstName)
  if (givenName) return capLength(givenName.split(' ')[0])

  const fullName = cleanNamePart(meta.full_name) || cleanNamePart(meta.name)
  if (fullName) return capLength(fullName.split(' ')[0])

  return null
}
