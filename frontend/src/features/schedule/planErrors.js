/*
 * Friendly messages for errors from the plan tables (semesters, planned_courses, planned_meetings) and the
 * catalog. Postgres error codes arrive on `error.code`; constraint names in `error.message`/`details`.
 */
export const PLAN_NETWORK_ERROR = "Can't reach CertPath right now. Check your connection and try again."
export const PLAN_GENERIC_ERROR = 'Something went wrong. Please try again.'

const isNetworkError = (error) => (
  error?.name === 'TypeError' || error instanceof TypeError || /Failed to fetch|NetworkError|fetch failed/i.test(error?.message ?? '')
)

export function mapPlanError(error) {
  if (!error) return null
  if (isNetworkError(error)) return PLAN_NETWORK_ERROR
  const text = `${error.message ?? ''} ${error.details ?? ''}`
  if (error.code === '23505') {
    if (/semesters_user_(name|term)_key/.test(text)) return 'You already have this semester'
    if (/planned_courses_semester_code_key/.test(text)) return 'This course is already in this semester'
    return 'That already exists'
  }
  if (error.code === '23514') {
    if (/code_format/.test(text)) return 'Course code must be in format AA999 (e.g., CS445)'
    if (/name_length/.test(text)) return 'Semester names must be 1–40 characters'
    if (/semesters_(season_valid|year_range|term_pair|name_matches_term)/.test(text)) return 'Pick a season and year for this semester'
    if (/credits/.test(text)) return 'Credits must be a positive number'
    return 'Some details are invalid. Check the form and try again.'
  }
  if (error.code === '22003') return 'One of the numbers is too large'
  // RLS refusals and expired sessions.
  if (error.code === '42501' || error.code === 'PGRST301' || error.status === 401) return 'Your session ended. Sign in again to keep planning.'
  return PLAN_GENERIC_ERROR
}

/**
 * Search text that is safe inside a PostgREST `.or()` filter: letters, digits, spaces and "-" only
 * (commas, parentheses, dots and wildcards would change the filter), spaces collapsed, max 50 chars.
 */
export function sanitizeSearchQuery(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 50).trim()
}
