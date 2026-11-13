import { ArrowLeft, ArrowRight } from 'lucide-react'

/*
 * Floating pill at the bottom centre of the calendar, level with the "Add class" button (same bottom
 * offset; this pill is 44px tall against the button's 56px, hence the extra 6px). Shows "Today" when
 * today is off screen, or the upcoming semester's name (see pickCalendarShortcut). The caller only
 * renders it while the student isn't scrolling, so it never sits on top of what they're moving through.
 *   shortcut  { kind: 'today', direction } | { kind: 'semester', semester }
 *   onToday / onSemester(semesterId)
 */
export default function CalendarShortcut({ shortcut, onToday, onSemester }) {
  const isToday = shortcut.kind === 'today'
  const label = isToday ? 'Go to today' : `Go to ${shortcut.semester.name}`

  return (
    <button
      // Keyed so switching between "Today" and a semester replays the entrance.
      key={isToday ? 'today' : shortcut.semester.id}
      type="button"
      onClick={isToday ? onToday : () => onSemester(shortcut.semester.id)}
      aria-label={label}
      title={label}
      data-testid="calendar-shortcut"
      className="pressable fixed bottom-[calc(5rem+6px+env(safe-area-inset-bottom))] left-1/2 z-40 inline-flex h-11 max-w-[calc(100vw-10rem)] -translate-x-1/2 animate-pop-in-fast items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-on-ink shadow-lg hover:bg-ink-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:bottom-[calc(2rem+6px)]"
    >
      {isToday && shortcut.direction === 'back' && <ArrowLeft size={16} aria-hidden="true" className="shrink-0" />}
      <span className="truncate">{isToday ? 'Today' : shortcut.semester.name}</span>
      {(isToday ? shortcut.direction === 'forward' : true) && <ArrowRight size={16} aria-hidden="true" className="shrink-0" />}
    </button>
  )
}
