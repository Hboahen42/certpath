const CODE = /^\s*([A-Za-z]{2,4})\s*-?\s*(\d{3})\s*$/

/** 'CY 410' / 'cy-410' / 'CY410' -> 'CY410' (how codes are stored); null when it isn't a course code. */
export function normalizeCourseCode(code) {
  const match = CODE.exec(typeof code === 'string' ? code : '')
  return match ? `${match[1].toUpperCase()}${match[2]}` : null
}

/** taken_courses row -> { courseCode, title }; null for malformed rows. */
export function takenCourseFromRow(row) {
  const courseCode = normalizeCourseCode(row?.course_code)
  const title = typeof row?.title === 'string' ? row.title.trim() : ''
  return courseCode && title ? { courseCode, title } : null
}

/** { courseCode, title } -> insert row, or null when the code or title isn't valid (title capped at 120). */
export function takenCourseToRow(course) {
  const courseCode = normalizeCourseCode(course?.courseCode)
  const title = typeof course?.title === 'string' ? course.title.replace(/\s+/g, ' ').trim().slice(0, 120) : ''
  return courseCode && title ? { course_code: courseCode, title } : null
}
