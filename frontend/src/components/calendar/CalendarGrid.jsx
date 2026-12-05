import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import CalendarEvent from './CalendarEvent'
import NowIndicator from './NowIndicator'
import { useDragToScroll } from '../../hooks/useDragToScroll'
import { isMeetingOnDate, isScheduledMeeting } from '../../features/schedule/courseModel'
import {
  addDays,
  dateOrdinal,
  formatDateKey,
  getEarliestMeetingStart,
  getViewAnchor,
  layoutDayEvents,
} from '../../features/schedule/calendarLayout'

// Hours drawn on the grid. The default "school day" is 6 AM–11 PM (the current-time line is hidden
// outside it). The full day is opt-in: Settings > Calendar > Show the full day (see `showFullDay`).
const SCHOOL_DAY_HOURS = { startHour: 6, endHour: 23 }
const FULL_DAY_HOURS = { startHour: 0, endHour: 24 }
const HOUR_HEIGHT = 64
const DESKTOP_TIME_COLUMN_WIDTH = 72
const MOBILE_TIME_COLUMN_WIDTH = 52
const MIN_DAY_WIDTH = 72
const BUFFER_DAYS = 28
const INITIAL_DAY_COUNT = 84
const EXTENSION_DAYS = 28
const EDGE_BUFFER_DAYS = 14
const VISIBLE_EDGE_TOLERANCE = 1
// Smooth jumps (Today, semester buttons) to a date this many days past the loaded range load the days in
// between and glide there; further away they jump instantly to a fresh range.
const MAX_SMOOTH_JUMP_DAYS = 400

const minutesToPixels = (minutes) => minutes * HOUR_HEIGHT / 60
const isWeekend = (date) => date.getDay() === 0 || date.getDay() === 6

function getVisibleRange(scroller, dates, dayWidth, timeColumnWidth) {
  const rightEdge = scroller.scrollLeft + scroller.clientWidth - timeColumnWidth
  const firstIndex = Math.min(
    dates.length - 1,
    Math.max(0, Math.floor((scroller.scrollLeft + VISIBLE_EDGE_TOLERANCE) / dayWidth))
  )
  const lastIndex = Math.min(
    dates.length - 1,
    Math.max(firstIndex, Math.ceil(
      (rightEdge - VISIBLE_EDGE_TOLERANCE) / dayWidth
    ) - 1)
  )

  return [dates[firstIndex], dates[lastIndex]]
}

/**
 * Horizontally scrolling day columns with an hour grid.
 *   now           Current Date (from useNow) for today's highlight and the current-time line.
 *   jumpRequest   { id, date, smooth } — scroll so `date` is in view (anchored per view, see
 *                 getViewAnchor). A new `id` triggers a jump; dates outside the rendered range are
 *                 loaded first. Used by the Today button and when switching semesters.
 *   showFullDay   false (default): 6 AM–11 PM. true: midnight to midnight, and when today is in view
 *                 the first scroll position also keeps the current time on screen. Not exposed in the
 *                 UI yet; intended for a Settings toggle.
 */
// Memoized: the parent re-renders whenever the visible range (toolbar label) changes, which happens many
// times during a scroll or glide; re-rendering hundreds of day columns each time made glides stutter.
export default memo(function CalendarGrid({
  view,
  courses,
  now,
  getCourseColor,
  selectedCourse,
  setSelectedCourse,
  jumpRequest,
  onVisibleRangeChange,
  showFullDay = false,
  showConflictHighlights = true,
}) {
  const { startHour, endHour } = showFullDay ? FULL_DAY_HOURS : SCHOOL_DAY_HOURS
  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, index) => startHour + index),
    [startHour, endHour]
  )
  const scrollerRef = useRef(null)
  const previousViewRef = useRef(view)
  const previousDayWidthRef = useRef(null)
  const initializedRef = useRef(false)
  const initialVerticalPositionRef = useRef(false)
  const appliedJumpRef = useRef(null)
  const pendingPrependedDaysRef = useRef(0)
  const extendingRef = useRef(false)
  // Position of the left edge in days (into `dates`; fractional, scrolling is free). Width changes restore
  // it, so the same part of the same day stays at the left edge.
  const leftDayIndexRef = useRef(BUFFER_DAYS)
  const [viewportWidth, setViewportWidth] = useState(() => (
    typeof window === 'undefined' ? 0 : window.innerWidth
  ))
  const [dateRange, setDateRange] = useState(() => ({
    start: addDays(getViewAnchor(now, view), -BUFFER_DAYS),
    count: INITIAL_DAY_COUNT,
  }))
  const [handledJumpId, setHandledJumpId] = useState(null)
  const [pendingJump, setPendingJump] = useState(null)

  const visibleDayCount = view === '3day' ? 3 : view === '5day' ? 5 : 7
  const timeColumnWidth = viewportWidth < 480
    ? MOBILE_TIME_COLUMN_WIDTH
    : DESKTOP_TIME_COLUMN_WIDTH
  const dayWidth = Math.max(
    MIN_DAY_WIDTH,
    (viewportWidth - timeColumnWidth) / visibleDayCount
  )

  // A new jump request. If the target isn't rendered yet: a smooth jump within MAX_SMOOTH_JUMP_DAYS grows
  // the range to reach it (so the glide passes through the days in between); anything else loads a fresh
  // range around the target and jumps there instantly.
  if (jumpRequest && jumpRequest.id !== handledJumpId) {
    const anchor = getViewAnchor(jumpRequest.date, view)
    const index = dateOrdinal(anchor) - dateOrdinal(dateRange.start)
    const fits = index >= 0 && index + visibleDayCount <= dateRange.count
    const daysOutside = index < 0 ? -index : index + visibleDayCount - dateRange.count
    let smooth = Boolean(jumpRequest.smooth)
    let prependedDays = 0
    setHandledJumpId(jumpRequest.id)
    if (!fits && smooth && daysOutside <= MAX_SMOOTH_JUMP_DAYS) {
      const start = index < 0 ? addDays(anchor, -BUFFER_DAYS) : dateRange.start
      const end = Math.max(dateOrdinal(dateRange.start) + dateRange.count, dateOrdinal(anchor) + visibleDayCount + BUFFER_DAYS)
      prependedDays = dateOrdinal(dateRange.start) - dateOrdinal(start)
      setDateRange({ start, count: end - dateOrdinal(start) })
    } else if (!fits) {
      smooth = false
      setDateRange({ start: addDays(anchor, -BUFFER_DAYS), count: INITIAL_DAY_COUNT })
    }
    setPendingJump({ id: jumpRequest.id, anchor, smooth, prependedDays })
  }

  const dates = useMemo(
    () => Array.from({ length: dateRange.count }, (_, index) => addDays(dateRange.start, index)),
    [dateRange]
  )
  // Every scheduled meeting, paired with its course. Unscheduled (online/TBA) meetings are listed
  // above the grid by Calendar.jsx instead.
  const meetingEvents = useMemo(
    () => courses.flatMap(course => (
      (course.meetings ?? []).filter(isScheduledMeeting).map(meeting => ({ course, meeting }))
    )),
    [courses]
  )
  // Laid out per date (not per weekday) so date ranges and date-specific conflicts are respected.
  const eventsByDate = useMemo(() => {
    const events = new Map()
    dates.forEach(date => {
      events.set(
        formatDateKey(date),
        layoutDayEvents(meetingEvents.filter(({ meeting }) => isMeetingOnDate(meeting, date)))
      )
    })
    return events
  }, [dates, meetingEvents])
  const surfaceWidth = timeColumnWidth + dates.length * dayWidth
  const todayKey = formatDateKey(now)
  // Mouse users can grab and drag the calendar; touch and trackpads scroll natively.
  useDragToScroll(scrollerRef)

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return undefined

    const observer = new ResizeObserver(([entry]) => {
      setViewportWidth(entry.contentRect.width)
    })
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || !viewportWidth) return
    // The first render guesses the width from the window; wait for the ResizeObserver's real width.
    // Positioning at the guessed width would put the wrong day at the left edge (seen with
    // prefers-reduced-motion: the 3-day view opened three days early).
    if (Math.abs(scroller.clientWidth - viewportWidth) >= 1) return

    const prependedDays = pendingPrependedDaysRef.current
    if (pendingJump && appliedJumpRef.current !== pendingJump.id) {
      appliedJumpRef.current = pendingJump.id
      pendingPrependedDaysRef.current = 0
      initializedRef.current = true
      const index = dateOrdinal(pendingJump.anchor) - dateOrdinal(dateRange.start)
      // Days were added before the current view to reach the target: keep the view still first, so the
      // glide starts from where the student is.
      if (pendingJump.prependedDays) scroller.scrollLeft += pendingJump.prependedDays * dayWidth
      leftDayIndexRef.current = index
      scroller.scrollTo({ left: index * dayWidth, behavior: pendingJump.smooth ? 'smooth' : 'auto' })
      if (pendingJump.smooth) {
        // Long smooth scrolls can stop a few pixels off (seen in Chromium and Firefox), leaving a sliver
        // of the previous day at the left edge. Finish the last pixels once the glide ends; if the
        // student scrolled away mid-glide it's nowhere near the target and is left alone.
        // Measured from the rendered column, so it's exact whatever the rounding.
        const anchorKey = formatDateKey(pendingJump.anchor)
        scroller.addEventListener('scrollend', () => {
          const column = scroller.querySelector(`[data-calendar-date="${anchorKey}"]`)
          if (!column) return
          const miss = column.getBoundingClientRect().left - scroller.getBoundingClientRect().left - timeColumnWidth
          if (Math.abs(miss) > 0.5 && Math.abs(miss) < 24) scroller.scrollLeft += miss
        }, { once: true })
      }
      // After an instant jump to another part of the year, re-pick the vertical position too.
      if (!pendingJump.smooth) initialVerticalPositionRef.current = false
    } else if (prependedDays) {
      leftDayIndexRef.current += prependedDays
      scroller.scrollLeft = leftDayIndexRef.current * dayWidth
      pendingPrependedDaysRef.current = 0
    } else if (!initializedRef.current) {
      leftDayIndexRef.current = BUFFER_DAYS
      scroller.scrollLeft = BUFFER_DAYS * dayWidth
      initializedRef.current = true
    } else if (previousViewRef.current !== view) {
      const currentDate = dates[Math.min(Math.round(leftDayIndexRef.current), dates.length - 1)] || dates[0]
      // Switching views keeps the same week: Sunday for the week view, that week's Monday otherwise.
      const weekStart = getViewAnchor(currentDate, 'week')
      const targetDate = view === 'week' ? weekStart : addDays(weekStart, 1)
      const targetIndex = Math.max(0, dateOrdinal(targetDate) - dateOrdinal(dateRange.start))
      leftDayIndexRef.current = targetIndex
      scroller.scrollLeft = targetIndex * dayWidth
    } else if (previousDayWidthRef.current && previousDayWidthRef.current !== dayWidth) {
      scroller.scrollLeft = leftDayIndexRef.current * dayWidth
    }

    previousViewRef.current = view
    previousDayWidthRef.current = dayWidth
    extendingRef.current = false

    if (
      !initialVerticalPositionRef.current &&
      scroller.clientHeight > 0 &&
      Math.abs(scroller.clientWidth - viewportWidth) < 1
    ) {
      const [firstVisibleDate, lastVisibleDate] = getVisibleRange(
        scroller,
        dates,
        dayWidth,
        timeColumnWidth
      )
      const firstVisibleIndex = dates.indexOf(firstVisibleDate)
      const lastVisibleIndex = dates.indexOf(lastVisibleDate)
      const visibleDates = dates.slice(firstVisibleIndex, lastVisibleIndex + 1)
      // Start an hour before the earliest class anywhere in view, so no visible class is cut off.
      // Full-day mode: or an hour before now, if today is in view and that's earlier (e.g. 5 AM),
      // so the current-time line is on screen.
      const earliestStart = getEarliestMeetingStart(meetingEvents, visibleDates)
      let scrollStart = earliestStart === null ? 8 * 60 : earliestStart - 60
      if (showFullDay && visibleDates.some(date => formatDateKey(date) === todayKey)) {
        scrollStart = Math.min(scrollStart, now.getHours() * 60 + now.getMinutes() - 60)
      }
      scrollStart = Math.max(startHour * 60, scrollStart)

      // Stop a little above the hour line so its label (centered on the line) isn't under the header.
      scroller.scrollTop = Math.max(0, minutesToPixels(scrollStart - startHour * 60) - 12)
      initialVerticalPositionRef.current = true
    }
  }, [meetingEvents, dateRange, dates, dayWidth, now, pendingJump, showFullDay, startHour, timeColumnWidth, todayKey, view, viewportWidth])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const scroller = scrollerRef.current
      if (!scroller) return
      const [start, end] = getVisibleRange(scroller, dates, dayWidth, timeColumnWidth)
      if (start && end) onVisibleRangeChange(start, end)
    })

    return () => cancelAnimationFrame(frame)
  }, [dateRange, dates, dayWidth, onVisibleRangeChange, pendingJump, timeColumnWidth, view])

  const handleScroll = (event) => {
    const scroller = event.currentTarget
    leftDayIndexRef.current = scroller.scrollLeft / dayWidth
    const [start, end] = getVisibleRange(scroller, dates, dayWidth, timeColumnWidth)
    if (start && end) onVisibleRangeChange(start, end)

    if (extendingRef.current) return
    if (scroller.scrollLeft < dayWidth * EDGE_BUFFER_DAYS) {
      extendingRef.current = true
      pendingPrependedDaysRef.current = EXTENSION_DAYS
      setDateRange(previous => ({
        start: addDays(previous.start, -EXTENSION_DAYS),
        count: previous.count + EXTENSION_DAYS,
      }))
    } else if (
      scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft <
      dayWidth * EDGE_BUFFER_DAYS
    ) {
      extendingRef.current = true
      setDateRange(previous => ({ ...previous, count: previous.count + EXTENSION_DAYS }))
    }
  }

  return (
    <div
      ref={scrollerRef}
      className="calendar-scroll-area min-h-0 w-full min-w-0 flex-1 overflow-auto overscroll-x-contain"
      // No scroll snapping: the calendar stays where the student leaves it (Today and semester jumps
      // still line a day up with the time column). The padding keeps focused classes clear of that column.
      style={{ scrollPaddingLeft: `${timeColumnWidth}px` }}
      onScroll={handleScroll}
      data-testid="calendar-scroll"
    >
      <div
        className="min-w-full"
        style={{ width: `${surfaceWidth}px` }}
        data-testid="calendar-surface"
      >
        <div
          className="sticky top-0 z-30 grid"
          style={{ gridTemplateColumns: `${timeColumnWidth}px repeat(${dates.length}, ${dayWidth}px)` }}
        >
          <div aria-hidden="true" className="sticky left-0 z-30 h-14 border-b border-r border-line bg-surface sm:h-16" />
          {dates.map(date => {
            const isToday = formatDateKey(date) === todayKey
            return (
              <div
                key={formatDateKey(date)}
                className="flex h-14 flex-col items-center justify-center gap-0.5 border-b border-r border-line bg-surface sm:h-16 sm:gap-1"
                data-calendar-date={formatDateKey(date)}
              >
                <span className="sr-only">
                  {date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                  {isToday && ' (today)'}
                </span>
                <span
                  aria-hidden="true"
                  className={`text-caption font-medium uppercase tracking-wide ${isToday ? 'text-accent' : 'text-ink-muted'}`}
                >
                  {date.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span
                  aria-hidden="true"
                  className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-headline tabular-nums ${
                    isToday ? 'bg-accent-fill text-on-tint' : 'text-ink'
                  }`}
                  data-today={isToday || undefined}
                >
                  {date.getDate()}
                </span>
              </div>
            )
          })}
        </div>

        <div
          className="grid"
          style={{ gridTemplateColumns: `${timeColumnWidth}px repeat(${dates.length}, ${dayWidth}px)` }}
        >
          <div className="sticky left-0 z-20 border-r border-line bg-surface">
            {hours.map(hour => (
              <div
                key={hour}
                className="relative"
                style={{ height: `${minutesToPixels(60)}px` }}
                data-time-label={hour}
              >
                {/* Labels sit centered on the hour line. The first one would be cut off by the header. */}
                {hour !== startHour && (
                  <span className="absolute right-2 top-0 -translate-y-1/2 whitespace-nowrap text-[11px] leading-none tabular-nums text-ink-muted">
                    {hour % 12 || 12} {hour >= 12 ? 'PM' : 'AM'}
                  </span>
                )}
              </div>
            ))}
          </div>

          {dates.map(date => {
            const dateKey = formatDateKey(date)
            const events = eventsByDate.get(dateKey) || []
            const isToday = dateKey === todayKey
            const background = isToday
              ? 'bg-accent/5'
              : isWeekend(date) && events.length === 0 ? 'bg-surface-raised' : 'bg-surface'
            return (
              <div
                key={dateKey}
                className={`relative overflow-hidden border-r border-grid ${background}`}
                style={{
                  height: `${minutesToPixels(hours.length * 60)}px`,
                  backgroundImage: 'linear-gradient(to bottom, var(--color-grid) 1px, transparent 1px)',
                  backgroundSize: `100% ${minutesToPixels(60)}px`,
                }}
                data-calendar-day={dateKey}
              >
                {events.map(({ course, meeting, start, end, left, width, isConflicting }) => {
                  const top = minutesToPixels(start - startHour * 60)
                  const height = minutesToPixels(end - start)
                  const isSelected = selectedCourse?.id === course.id
                  // Narrow blocks (week view on a phone, or several classes side by side) wrap the code and drop the icon and title.
                  const blockWidth = (dayWidth * width) / 100 - 4

                  return (
                    <div
                      key={`${course.id}-${meeting.id}-${dateKey}`}
                      // Opaque backing: dark-mode course tints are translucent and would show the grid lines.
                      className="absolute rounded-lg bg-surface"
                      style={{
                        top: `${top}px`,
                        height: `${height}px`,
                        left: `calc(${left}% + 2px)`,
                        width: `calc(${width}% - 4px)`,
                        // Blocks never overlap; the selected one is lifted (scaled) above its neighbours.
                        zIndex: isSelected ? 10 : 1,
                      }}
                      data-testid="calendar-event"
                      data-course-code={course.courseCode}
                      data-course-start={meeting.startTime}
                      data-course-end={meeting.endTime}
                      data-event-top={top}
                      data-event-height={height}
                      data-conflict={isConflicting}
                    >
                      <CalendarEvent
                        course={course}
                        meeting={meeting}
                        color={getCourseColor(course.courseCode)}
                        isSelected={isSelected}
                        isConflicting={isConflicting}
                        showConflictHighlight={showConflictHighlights}
                        blockWidth={blockWidth}
                        blockHeight={height}
                        onClick={() => setSelectedCourse(course)}
                      />
                    </div>
                  )
                })}
                {isToday && (
                  <NowIndicator
                    now={now}
                    startHour={startHour}
                    endHour={endHour}
                    minutesToPixels={minutesToPixels}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
})
