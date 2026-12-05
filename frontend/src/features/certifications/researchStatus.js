import { KEY_PROBLEM_KINDS } from './aiErrors'

/**
 * Groups the backend's research rows for the status card:
 *   { pending: rows, failed: rows, done: rows, keyProblem: error kind | null, matchCount }
 * keyProblem is set when a failure means the saved key needs fixing (open settings, or retry after adding credit).
 * Malformed rows are ignored.
 */
export function summarizeResearch(rows) {
  const valid = (Array.isArray(rows) ? rows : [])
    .filter(row => row && typeof row.courseCode === 'string' && typeof row.status === 'string')
  const byStatus = status => valid.filter(row => row.status === status)
  const failed = byStatus('failed')
  const done = byStatus('done')
  return {
    pending: byStatus('pending'),
    failed,
    done,
    keyProblem: failed.find(row => KEY_PROBLEM_KINDS.has(row.errorKind))?.errorKind ?? null,
    matchCount: done.reduce((total, row) => total + (Array.isArray(row.results) ? row.results.length : 0), 0),
  }
}

/** Requests per course lookup (a web-search call, then a summary call). Shown so students can judge the cost. */
export const REQUESTS_PER_COURSE = 2

/**
 * The "ask first" text for a big batch: CertPath looks a few courses up on its own and asks before more.
 *   codesCount     courses waiting for the student's OK
 *   providerName   'Claude' | 'ChatGPT'
 *   sharing        the student's shared-results choice (true = on)
 */
export function confirmationText(codesCount, providerName, sharing = false) {
  const count = Math.max(0, Number(codesCount) || 0)
  const courses = `${count} ${count === 1 ? 'course' : 'courses'}`
  const requests = count * REQUESTS_PER_COURSE
  const base = `Looking up ${courses} takes about ${requests} AI requests on your ${providerName} key, plus a few web `
    + 'searches each. Each course is only looked up once.'
  return sharing === true
    ? `${base} Recent shared research was reused for matching SEMO courses, avoiding repeat AI searches.`
    : `${base} Turn on shared course research in AI settings so CertPath can reuse recent results for the same SEMO course.`
}
