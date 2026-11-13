/**
 * Apple Calendar-style current-time line: a red dot and line across today's column.
 * Hidden outside the visible hour range. `top` is computed by the grid's own scale.
 */
export default function NowIndicator({ now, startHour, endHour, minutesToPixels }) {
  const minutes = now.getHours() * 60 + now.getMinutes()
  if (minutes < startHour * 60 || minutes >= endHour * 60) return null

  return (
    <div
      aria-hidden="true"
      // Above class blocks (selected ones use z-10), below the sticky hour column (z-20).
      className="pointer-events-none absolute inset-x-0 z-[15] flex -translate-y-1/2 items-center"
      style={{ top: `${minutesToPixels(minutes - startHour * 60)}px` }}
      data-testid="now-indicator"
    >
      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger ring-2 ring-surface" />
      <span className="h-0.5 flex-1 bg-danger" />
    </div>
  )
}
