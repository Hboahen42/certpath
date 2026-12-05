// Course block palette: a tinted fill with dark text of the same hue. Red/rose is left out on purpose
// so it never looks like the red used for schedule conflicts. Dark mode (the `dark:` classes follow the
// app's theme, like the tokens in index.css): a translucent tint of the same hue on the dark surface with
// near-white text.
export const COURSE_COLORS = [
  'bg-sky-100 text-sky-950 dark:bg-sky-500/20 dark:text-sky-100',
  'bg-violet-100 text-violet-950 dark:bg-violet-500/20 dark:text-violet-100',
  'bg-orange-100 text-orange-950 dark:bg-orange-500/20 dark:text-orange-100',
  'bg-emerald-100 text-emerald-950 dark:bg-emerald-500/20 dark:text-emerald-100',
  'bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-100',
  'bg-cyan-100 text-cyan-950 dark:bg-cyan-500/20 dark:text-cyan-100',
  'bg-fuchsia-100 text-fuchsia-950 dark:bg-fuchsia-500/20 dark:text-fuchsia-100',
]

/**
 * Colour classes for a course: each distinct course code gets the next colour in order of first
 * appearance in `courses`, so a course keeps its colour everywhere it's shown (calendar, details).
 * Unknown codes get the first colour.
 */
export function getCourseColor(courseCode, courses = []) {
  const codes = [...new Set((Array.isArray(courses) ? courses : []).map(course => course?.courseCode))]
  const index = codes.indexOf(courseCode)
  return COURSE_COLORS[(index >= 0 ? index : 0) % COURSE_COLORS.length]
}
