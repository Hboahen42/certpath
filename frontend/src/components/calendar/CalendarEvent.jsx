import { AlertTriangle } from 'lucide-react'
import { courseLabel, getMeetingRange } from '../../features/schedule/courseModel'
import { formatTimeRange12h } from '../../lib/time'
import { compactLineBudget } from './compactLayout'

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
 * One scheduled meeting of a course on the grid, labelled like SEMO's schedule: "CS 480-FX2" for a
 * catalog section, "CS 480" for a manual class. What fits depends on the block:
 *   code always; time from 30 minutes; title from 55 minutes; location from 75 minutes (md and up).
 *   blockWidth  rendered width in px: under 72px is compact, e.g. a phone's week view or side-by-side
 *               conflicting classes. A compact block wraps the label over up to three lines
 *               ("CS / 480- / FX2"), then shows the time and location one line each, cut off with an
 *               ellipsis; how many lines each part gets depends on blockHeight (see compactLineBudget).
 *               No warning icon or title (a conflict still shows as the red hatch).
 *               The larger label size is used from 130px.
 *   blockHeight rendered height in px, used only by compact blocks.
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
  const isWide = blockWidth >= 130
  const { start, end } = getMeetingRange(meeting)
  const duration = end - start
  const timeRange = formatTimeRange12h(meeting.startTime, meeting.endTime)
  const label = courseLabel(course)
  const isHighlighted = isConflicting && showConflictHighlight
  const budget = isCompact ? compactLineBudget(blockHeight, Boolean(meeting.location)) : null

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} ${course.title}, ${timeRange}${meeting.location ? `, ${meeting.location}` : ''}${isConflicting ? ', overlaps another class' : ''}`}
      title={`${label} · ${course.title} · ${timeRange}`}
      style={isHighlighted ? CONFLICT_STYLE : undefined}
      className={`flex h-full w-full flex-col items-stretch justify-start overflow-hidden rounded-lg text-left transition-[filter,scale,box-shadow] duration-200 hover:brightness-95 dark:hover:brightness-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
        isCompact ? 'p-1' : 'px-1.5 py-1'
      } ${color} ${isSelected ? 'scale-[1.02] shadow-md' : ''}`}
    >
      {isCompact ? (
        <>
          <span className="wrap-break-word text-[11px] font-bold leading-[14px]" style={clampLines(budget.labelLines)}>
            {label}
          </span>
          {budget.timeLines > 0 && (
            <span className="block truncate text-[10px] font-semibold leading-[14px] tabular-nums text-current/75">
              {timeRange}
            </span>
          )}
          {budget.locationLines > 0 && (
            <span className="block truncate text-[10px] font-semibold leading-[14px] text-current/65">
              {meeting.location}
            </span>
          )}
        </>
      ) : (
        <>
          <span className={`flex items-center gap-1 font-bold ${isWide ? 'text-sm leading-4' : 'text-xs leading-4'}`}>
            {isHighlighted && <AlertTriangle size={12} aria-hidden="true" className="shrink-0 text-danger" />}
            <span className="truncate">{label}</span>
          </span>
          {duration >= 30 && (
            <span className="block truncate text-xs leading-[14px] tabular-nums text-current/80">
              {timeRange}
            </span>
          )}
          {duration >= 55 && (
            <span className="block truncate text-xs leading-4 text-current/85">
              {course.title}
            </span>
          )}
          {duration >= 75 && meeting.location && (
            <span className="hidden truncate text-xs leading-[14px] text-current/65 md:block">
              {meeting.location}
            </span>
          )}
        </>
      )}
    </button>
  )
}
