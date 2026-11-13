/*
 * The floating shortcut under the calendar (components/calendar/CalendarShortcut.jsx):
 *   { kind: 'today', direction }  today is off screen: go back to it. direction 'back' when the visible
 *                                 days are after today (arrow pointing left), 'forward' when before.
 *   { kind: 'semester', semester } today is on screen and a later semester already has classes
 *                                 (findUpcomingSemester): go to it.
 *   null                          nothing to offer.
 * `visibleRange` is { start, end } (dates of the first and last visible day) or null before the grid
 * has measured, in which case nothing is offered yet.
 */
const dayNumber = date => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5)

export function pickCalendarShortcut({ visibleRange, today, upcoming = null }) {
  if (!visibleRange) return null
  const todayNumber = dayNumber(today)
  if (todayNumber < dayNumber(visibleRange.start)) return { kind: 'today', direction: 'back' }
  if (todayNumber > dayNumber(visibleRange.end)) return { kind: 'today', direction: 'forward' }
  return upcoming ? { kind: 'semester', semester: upcoming.semester } : null
}
