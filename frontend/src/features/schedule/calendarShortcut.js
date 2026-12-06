/*
 * The floating shortcut under the calendar (components/calendar/CalendarShortcut.jsx):
 *   { kind: 'semester', semester, direction }  the visible days are outside the selected semester (and today
 *                                 isn't in it): go back to that semester. direction 'forward' when the semester
 *                                 is after the visible days, 'back' when before. Without this, a student with one
 *                                 semester who pressed Today had no way back to it (no adjacent semester buttons).
 *   { kind: 'today', direction }  today is off screen: go back to it. direction 'back' when the visible
 *                                 days are after today (arrow pointing left), 'forward' when before.
 *   null                          nothing to offer.
 * `visibleRange` is { start, end } (dates of the first and last visible day) or null before the grid
 * has measured, in which case nothing is offered yet. `selected` is { semester, range: { start, end } } for the
 * selected semester (range from semesterDateRange), or null when the calendar can't change semesters.
 */
const dayNumber = date => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5)

export function pickCalendarShortcut({ visibleRange, today, selected = null }) {
  if (!visibleRange) return null
  const first = dayNumber(visibleRange.start)
  const last = dayNumber(visibleRange.end)
  const todayNumber = dayNumber(today)

  if (selected?.semester && selected.range) {
    const semesterStart = dayNumber(selected.range.start)
    const semesterEnd = dayNumber(selected.range.end)
    const isOutside = last < semesterStart || first > semesterEnd
    // When today is inside the semester, "Today" already leads back into it, so it wins.
    const todayInSemester = todayNumber >= semesterStart && todayNumber <= semesterEnd
    if (isOutside && !todayInSemester) {
      return { kind: 'semester', semester: selected.semester, direction: last < semesterStart ? 'forward' : 'back' }
    }
  }

  if (todayNumber < first) return { kind: 'today', direction: 'back' }
  if (todayNumber > last) return { kind: 'today', direction: 'forward' }
  return null
}
