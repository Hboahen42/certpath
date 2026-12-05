/*
 * The floating shortcut under the calendar (components/calendar/CalendarShortcut.jsx):
 *   { kind: 'today', direction }  today is off screen: go back to it. direction 'back' when the visible
 *                                 days are after today (arrow pointing left), 'forward' when before.
 *   null                          today is already visible, or the grid has not measured yet.
 * `visibleRange` is { start, end } (dates of the first and last visible day) or null before the grid
 * has measured, in which case nothing is offered yet.
 */
const dayNumber = date => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5)

export function pickCalendarShortcut({ visibleRange, today }) {
  if (!visibleRange) return null
  const todayNumber = dayNumber(today)
  if (todayNumber < dayNumber(visibleRange.start)) return { kind: 'today', direction: 'back' }
  if (todayNumber > dayNumber(visibleRange.end)) return { kind: 'today', direction: 'forward' }
  return null
}
