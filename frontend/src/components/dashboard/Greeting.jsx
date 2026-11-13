import { useGreeting } from '../../hooks/useGreeting'

/**
 * Rotating, context-aware greeting for the Schedule page.
 * See hooks/useGreeting.js for when it changes; lines live in features/greeting/greetingLines.js.
 *   ignoreConflicts  Conflict highlights are hidden: skip the "Uh oh" conflict lines.
 *   trailing  Optional element shown on the headline's line, at the right (the semester selector).
 *             It sits outside the animated text, so it isn't re-mounted when the greeting changes.
 */
export default function Greeting({ firstName = null, courses, now, ignoreConflicts = false, trailing = null }) {
  const greeting = useGreeting({ firstName, courses, now, ignoreConflicts })

  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between gap-3">
        {/* Keyed by line id so a switch (e.g. to "Heads up" before class) replays the entrance animation. */}
        <h1
          key={`headline-${greeting.id}`}
          className="line-clamp-2 min-w-0 animate-greeting-in break-words text-title text-ink sm:text-large-title"
        >
          {greeting.headline}
        </h1>
        {trailing && <div className="shrink-0">{trailing}</div>}
      </div>
      <p
        key={`subtitle-${greeting.id}`}
        className="mt-1 animate-greeting-in text-body text-ink-muted"
        data-testid="greeting-subtitle"
      >
        {greeting.subtitle}
      </p>
    </div>
  )
}
