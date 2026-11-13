import { getSemesterSummary } from './scheduleStats'
import { semesterTerm } from './semesterManager'

/*
 * SEMO undergraduate credit-hour limits per semester (REQ-4, given by the user on 2026-12-04; replaces the
 * earlier 7-course limit). Up to `normal` is a normal load; up to `max` needs advisor approval, so it is
 * allowed with a note; above `max` an add is refused. Summer's limits cover all summer sessions together.
 * Semesters without a season (custom names like "My plan") have no credit limit.
 * Courses without credits (optional on manually added classes) count as 0.
 */
export const CREDIT_LIMITS = {
  Fall: { normal: 18, max: 20 },
  Spring: { normal: 18, max: 20 },
  Summer: { normal: 9, max: 13 },
}

const toCredits = value => {
  const credits = Number(value)
  return Number.isFinite(credits) && credits > 0 ? credits : 0
}
// 0.1-step sums can pick up float noise (18.000000000000004 would read as "over 18").
const roundCredits = value => Math.round(value * 10) / 10

/** { normal, max } for the semester's season, or null when it has no season. */
export function creditLimitsFor(semester) {
  const term = semesterTerm(semester)
  return term ? CREDIT_LIMITS[term.season] ?? null : null
}

/**
 * The semester's credit load with `addedCredits` more: { total, limits, status }.
 * status: 'none' (no limits for this semester), 'normal', 'approval' (above normal, up to max) or 'over'.
 */
export function creditLoad(semester, courses = [], addedCredits = 0) {
  const total = roundCredits(getSemesterSummary(courses).credits + toCredits(addedCredits))
  const limits = creditLimitsFor(semester)
  if (!limits) return { total, limits: null, status: 'none' }
  let status = 'normal'
  if (total > limits.max) status = 'over'
  else if (total > limits.normal) status = 'approval'
  return { total, limits, status }
}

const termPhrase = limits => (limits === CREDIT_LIMITS.Summer ? 'a summer term' : 'a fall or spring semester')

/**
 * Why a class with `addedCredits` can't be added, or null when it can. A class without credits never
 * makes the load heavier, so it is always allowed (even in a semester already over the limit).
 */
export function creditLimitError(semester, courses, addedCredits) {
  if (toCredits(addedCredits) === 0) return null
  const { total, limits, status } = creditLoad(semester, courses, addedCredits)
  if (status !== 'over') return null
  return `This would bring ${semester.name} to ${total} credit hours. SEMO allows at most ${limits.max} in ${termPhrase(limits)}`
}

/** The note for a load that needs advisor approval ("More than 18 credit hours needs advisor approval at SEMO"). */
export function advisorApprovalNote(limits) {
  return `More than ${limits.normal} credit hours needs advisor approval at SEMO`
}

/** Shown when nothing with credits fits any more: "Fall 2026 already has 20 credit hours, the most SEMO allows in …". */
export function creditLimitReachedMessage(semester, courses) {
  const { total, limits } = creditLoad(semester, courses)
  if (!limits || total < limits.max) return null
  return `${semester.name} already has ${total} credit hours, the most SEMO allows in ${termPhrase(limits)}`
}
