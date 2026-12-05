import { AlertTriangle } from 'lucide-react'
import { courseLabel } from '../../features/schedule/courseModel'
import { formatTimeRange12h } from '../../lib/time'
import { compactLineBudget, regularLineBudget } from './compactLayout'

// Red diagonal hatch over the course colour for a class that overlaps another.
const CONFLICT_STYLE = {
  backgroundImage:
    'repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-danger) 14%, transparent) 0 6px, transparent 6px 12px)',
}

// Cuts text off after `lines` lines with an ellipsis (the count changes per block, so it is inline).
const clampLines = (lines) => ({
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: lines,
  overflow: 'hidden',
})

/**
 * The bold course code is always shown; smaller time and location lines are added when the block has
 * room. Blocks narrower than 72px wrap the label over up to three lines and prioritize location over time.
 *   showConflictHighlight  false when the student turned conflict highlights off in the toolbar: a
 *               conflicting block then looks like any other (screen readers still hear "overlaps another class").
 * Content is pinned to the top (buttons centre it by default).
 * CalendarGrid only renders scheduled meetings, so the time range exists.
 */
export default function CalendarEvent({
  course, meeting, color, isSelected, isConflicting = false, showConflictHighlight = true,
  blockWidth = 200, blockHeight = 200, onClick,
}) {
  const isCompact = blockWidth < 72
  const timeRange = formatTimeRange12h(meeting.startTime, meeting.endTime)
  const label = courseLabel(course)
  const hasTime = Boolean(timeRange)
  const hasLocation = Boolean(meeting.location)
  const isHighlighted = isConflicting && showConflictHighlight
  const budget = isCompact
    ? compactLineBudget(blockHeight, hasTime, hasLocation)
    : regularLineBudget(blockHeight, hasTime, hasLocation)

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} ${course.title}, ${timeRange}${meeting.location ? `, ${meeting.location}` : ''}${isConflicting ? ', overlaps another class' : ''}`}
      title={`${label} · ${timeRange}${meeting.location ? ` · ${meeting.location}` : ''}`}
      style={isHighlighted ? CONFLICT_STYLE : undefined}
      className={`flex h-full w-full flex-col items-stretch justify-start overflow-hidden rounded-lg text-left transition-[filter,scale,box-shadow] duration-200 hover:brightness-95 dark:hover:brightness-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
        isCompact ? 'p-1' : 'px-1.5 py-1'
      } ${color} ${isSelected ? 'scale-[1.02] shadow-md' : ''}`}
    >
      {isCompact ? (
        <>
          <span className="wrap-break-word text-[11px] font-bold leading-3" style={clampLines(budget.labelLines)}>
            {label}
          </span>
          {budget.timeLines > 0 && (
            <span className="block truncate text-[10px] leading-3 tabular-nums text-current/85">
              {timeRange}
            </span>
          )}
          {budget.locationLines > 0 && (
            <span className="block truncate text-[10px] leading-3 text-current/65">
              {meeting.location}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="flex items-center gap-1 text-[11px] font-bold leading-[14px]">
            {isHighlighted && <AlertTriangle size={12} aria-hidden="true" className="shrink-0 text-danger" />}
            <span className="truncate">{label}</span>
          </span>
          {budget.timeLines > 0 && (
            <span className="block truncate text-[10px] leading-3 tabular-nums text-current/85">
              {timeRange}
            </span>
          )}
          {budget.locationLines > 0 && (
            <span className="block truncate text-[10px] leading-3 text-current/65">
              {meeting.location}
            </span>
          )}
        </>
      )}
    </button>
  )
}
