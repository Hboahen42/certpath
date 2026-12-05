import { ArrowLeft, ArrowRight } from 'lucide-react'

/*
 * Floating shortcut to today when it's off screen. The semester selector and toolbar buttons handle
 * semester changes. The caller only renders this while the student isn't scrolling.
 */
export default function CalendarShortcut({ shortcut, onToday }) {
  const label = 'Go to today'

  return (
    <button
      type="button"
      onClick={onToday}
      aria-label={label}
      title={label}
      data-testid="calendar-shortcut"
      className="pressable fixed bottom-[calc(5rem+6px+env(safe-area-inset-bottom))] left-1/2 z-40 inline-flex h-11 max-w-[calc(100vw-10rem)] -translate-x-1/2 animate-pop-in-fast items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-on-ink shadow-lg hover:bg-ink-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:bottom-[calc(2rem+6px)]"
    >
      {shortcut.direction === 'back' && <ArrowLeft size={16} aria-hidden="true" className="shrink-0" />}
      <span className="truncate">Today</span>
      {shortcut.direction === 'forward' && <ArrowRight size={16} aria-hidden="true" className="shrink-0" />}
    </button>
  )
}
