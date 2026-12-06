import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, EyeOff } from 'lucide-react'
import CalendarGrid from './CalendarGrid'
import CalendarViewSwitcher from './CalendarViewSwitcher'
import CalendarShortcut from './CalendarShortcut'
import { useScrollIdle } from '../../hooks/useScrollIdle'
import { pickCalendarShortcut } from '../../features/schedule/calendarShortcut'
import { useCalendarState } from '../../hooks/useCalendarState'
import { courseLabel, getDisplayMeetings, hasScheduledMeeting } from '../../features/schedule/courseModel'
import { findConflicts } from '../../features/schedule/scheduleStats'
import { formatRangeLabel, getSemesterJumpTarget, getSemesterSpan } from '../../features/schedule/calendarLayout'
import { findSemesterForRange, getAdjacentSemesters, semesterDateRange } from '../../features/schedule/semesterManager'

// A glide that never reaches its target (the student scrolled away mid-way) stops waiting after this.
const GLIDE_TIMEOUT_MS = 4000

const isOnlineMeeting = (meeting) => /^(web|online)$/i.test(meeting.location ?? '')

const unscheduledLabel = (meetings) => {
  if (meetings.some(isOnlineMeeting)) return 'Online'
  return meetings.length > 0 ? 'Time TBA' : 'No set time'
}

// Jumps to the semester before or after the selected one (by date). On phones, the next-term button
// sits on the row below the view switcher, opposite the previous-term button.
function SemesterJumpButton({ semester, direction, onSelect, showName = false }) {
  const Icon = direction === 'previous' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={() => onSelect(semester.id)}
      aria-label={`Go to ${semester.name}`}
      title={`Go to ${semester.name}`}
      className={`pressable inline-flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-full border border-line-strong bg-surface text-xs font-medium text-ink hover:bg-fill focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
        showName ? 'px-2.5' : 'lg:px-2.5'
      } ${direction === 'previous' ? (showName ? 'pr-3' : 'lg:pr-3') : (showName ? 'pl-3' : 'lg:pl-3')}`}
    >
      {direction === 'previous' && <Icon size={15} aria-hidden="true" />}
      <span aria-hidden="true" className={`max-w-32 truncate ${showName ? '' : 'hidden lg:inline'}`}>{semester.name}</span>
      {direction === 'next' && <Icon size={15} aria-hidden="true" />}
    </button>
  )
}

/*
 * showConflictHighlights / onToggleConflictHighlights: owned by the page (the greeting uses it too).
 * showFullDay: Settings > Calendar > Show the full day (midnight to midnight instead of 6 AM–11 PM).
 * onSelectSemester: present when semesters can be changed from here: the previous/next buttons glide to
 * a semester (see glideToSemester) and select it through onAutoSelectSemester on arrival.
 * semesters / onAutoSelectSemester: scrolling past the selected semester's dates selects the semester
 * that covers the visible days (see findSemesterForRange); that switch doesn't move the calendar.
 * returnToSemesterRequest: a number the page increases to bring the calendar back to the selected semester
 * (the student picked the semester that was already selected from the semester menu).
 */
export default function Calendar({
  courses = [],
  semesters = [],
  selectedSemester,
  onAutoSelectSemester,
  onSelectSemester,
  selectedCourse,
  onSelectCourse,
  now,
  showConflictHighlights = true,
  onToggleConflictHighlights,
  showFullDay = false,
  returnToSemesterRequest = 0,
}) {
  const {
    view,
    setView,
    getCourseColor,
  } = useCalendarState(courses)
  const [visibleRange, setVisibleRange] = useState(null)

  const semesterCourses = useMemo(
    () => courses.filter(course => course.semester === selectedSemester),
    [courses, selectedSemester]
  )
  const conflictCount = useMemo(() => findConflicts(semesterCourses).length, [semesterCourses])
  const { previous: previousSemester, next: nextSemester } = useMemo(
    () => getAdjacentSemesters(semesters, courses, selectedSemester),
    [semesters, courses, selectedSemester]
  )
  // Floating "Today" pill, shown only when today is off screen and scrolling has stopped.
  const isScrollIdle = useScrollIdle()
  const hasSemesterJumps = Boolean(onSelectSemester && (previousSemester || nextSemester))
  const selectedSemesterEntry = semesters.find(semester => semester.id === selectedSemester) ?? null
  const semesterRange = useMemo(
    () => semesterDateRange(selectedSemesterEntry, semesterCourses),
    [selectedSemesterEntry, semesterCourses]
  )
  // The pill offers "Today", or the selected semester when the visible weeks are outside it (e.g. after pressing
  // Today with only Spring 2027 planned in December).
  const shortcut = pickCalendarShortcut({
    visibleRange,
    today: now,
    selected: onSelectSemester && selectedSemesterEntry ? { semester: selectedSemesterEntry, range: semesterRange } : null,
  })

  // Where the grid should scroll to. On first load the grid already starts at today, so only jump
  // when the selected semester is entirely in the future or past (e.g. Spring 2027 while it's November).
  const [jumpRequest, setJumpRequest] = useState(() => {
    const target = getSemesterJumpTarget(semesterCourses, now, semesterRange)
    return target && !target.isToday ? { id: 1, date: target.date, smooth: false } : null
  })
  // A semester button (toolbar or floating shortcut) glides to that semester like Today does, instead of
  // selecting it first and jumping. The semester is selected on arrival (or on the way, by the usual
  // scroll-based switch) without a second jump. Cleared after a while if the glide was interrupted.
  const [glideTarget, setGlideTarget] = useState(null) // { semesterId, date }
  useEffect(() => {
    if (!glideTarget) return undefined
    const timer = setTimeout(() => setGlideTarget(null), GLIDE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [glideTarget])
  // Only sets state, so it can also run while rendering (see returnToSemesterRequest below).
  const glideToSemester = (semesterId) => {
    const semester = semesters.find(entry => entry.id === semesterId)
    if (!semester) return
    const own = courses.filter(course => course.semester === semesterId)
    const target = getSemesterJumpTarget(own, now, semesterDateRange(semester, own))
    setGlideTarget({ semesterId, date: target.date })
    requestJump(target.date, true)
  }

  const requestJump = (date, smooth) => {
    setJumpRequest(previous => ({ id: (previous?.id ?? 0) + 1, date, smooth }))
  }

  // The page asked to go back to the selected semester (picked again from the semester menu): glide there.
  const [seenReturnRequest, setSeenReturnRequest] = useState(returnToSemesterRequest)
  if (returnToSemesterRequest !== seenReturnRequest) {
    setSeenReturnRequest(returnToSemesterRequest)
    glideToSemester(selectedSemester)
  }

  // Switching semesters: go to today if it falls inside the semester, otherwise to its first class.
  const firstClassTime = getSemesterSpan(semesterCourses)?.firstDate?.getTime() ?? null
  const [jumpedForSemester, setJumpedForSemester] = useState(selectedSemester)
  const [seenFirstClassTime, setSeenFirstClassTime] = useState(firstClassTime)
  // Set just before asking the page to select a semester because of scrolling: the calendar is already
  // showing that semester's dates, so it must not jump.
  const [autoSelectedSemester, setAutoSelectedSemester] = useState(null)
  if (selectedSemester !== jumpedForSemester) {
    setJumpedForSemester(selectedSemester)
    setSeenFirstClassTime(firstClassTime)
    const target = getSemesterJumpTarget(semesterCourses, now, semesterRange)
    if (selectedSemester === autoSelectedSemester) setAutoSelectedSemester(null)
    else if (target) requestJump(target.date, false)
  } else if (firstClassTime !== seenFirstClassTime) {
    // The semester just got its first dated class (e.g. a Spring 2027 class added in November): go to
    // it, or the student would see an empty week and think nothing was saved.
    setSeenFirstClassTime(firstClassTime)
    if (seenFirstClassTime === null) {
      const target = getSemesterJumpTarget(semesterCourses, now, semesterRange)
      if (target && !target.isToday) requestJump(target.date, true)
    }
  }

  // Courses with no set day/time at all (fully online / TBA, or no meetings) can't be placed on the grid,
  // so they're listed above it. Flex courses (a class time plus an online meeting) only appear on the grid.
  const unscheduled = useMemo(
    () => semesterCourses
      .filter(course => !hasScheduledMeeting(course))
      .map(course => ({ course, meetings: getDisplayMeetings(course) })),
    [semesterCourses]
  )

  // The visible-range callback is stable (the grid calls it from scroll handlers), so it reads the
  // latest semesters and selection from here.
  const latestRef = useRef(null)
  useEffect(() => {
    latestRef.current = { semesters, courses, selectedSemester, onAutoSelectSemester, glideTarget }
  })

  // Stable (only state setters as dependencies), so the memoized grid isn't re-rendered by it; everything
  // that changes is read through latestRef.
  const handleVisibleRangeChange = useCallback((start, end) => {
    setVisibleRange(previous => (
      previous?.start.toDateString() === start.toDateString() &&
      previous?.end.toDateString() === end.toDateString()
        ? previous
        : { start, end }
    ))

    const latest = latestRef.current
    if (!latest?.onAutoSelectSemester) return
    const glide = latest.glideTarget
    if (glide && start <= glide.date && glide.date <= end) {
      // Arrived at a semester button's target.
      setGlideTarget(null)
      if (glide.semesterId !== latest.selectedSemester) {
        setAutoSelectedSemester(glide.semesterId)
        latest.onAutoSelectSemester(glide.semesterId)
      }
      return
    }
    const next = findSemesterForRange(latest.semesters, latest.courses, latest.selectedSemester, start, end)
    if (next) {
      setAutoSelectedSemester(next)
      latest.onAutoSelectSemester(next)
    }
  }, [setVisibleRange, setGlideTarget, setAutoSelectedSemester])

  const conflictWord = conflictCount === 1 ? 'conflict' : 'conflicts'

  return (
    <section className="flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-md">
      {/* One row on every size; on phones the label is shortened ("Nov 19 – 21") to make room. */}
      <div className="flex items-center gap-2 border-b border-line px-3 py-2 sm:px-4 sm:py-2.5">
        <h2 className="min-w-0 flex-1 truncate text-body font-semibold tracking-tight text-ink sm:flex-none sm:text-headline">
          {visibleRange ? (
            <>
              <span className="sm:hidden">{formatRangeLabel(visibleRange.start, visibleRange.end, { short: true })}</span>
              <span className="hidden sm:inline">{formatRangeLabel(visibleRange.start, visibleRange.end)}</span>
            </>
          ) : 'Loading calendar'}
        </h2>
        {conflictCount > 0 && (
          // Doubles as the switch for the red conflict styling on the grid, for students who have to keep
          // a conflict (e.g. a flex class they'll attend online that week). The count stays visible either way.
          <button
            type="button"
            onClick={onToggleConflictHighlights}
            aria-pressed={showConflictHighlights}
            aria-label={`${conflictCount} ${conflictWord}. Highlight conflicts on the calendar`}
            title={showConflictHighlights ? 'Hide conflict highlights' : 'Show conflict highlights'}
            className={`pressable inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-caption font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:px-2.5 ${
              showConflictHighlights
                ? 'bg-danger-soft text-danger hover:brightness-95 dark:hover:brightness-125'
                : 'border border-line-strong bg-surface text-ink-soft hover:bg-fill'
            }`}
          >
            {showConflictHighlights
              ? <AlertTriangle size={13} aria-hidden="true" />
              : <EyeOff size={13} aria-hidden="true" />}
            {conflictCount}{' '}
            {/* Phones show the icon and number; the word is still read out. */}
            <span aria-hidden="true" className="hidden sm:inline">{conflictWord}</span>
          </button>
        )}
        {hasSemesterJumps && previousSemester && (
          // Keep the previous-term jump by the date range; on phones it gets its own row.
          <div className="hidden shrink-0 items-center gap-1 sm:flex">
            <SemesterJumpButton semester={previousSemester} direction="previous" onSelect={glideToSemester} />
          </div>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {hasSemesterJumps && nextSemester && (
            <div className="hidden sm:block">
              <SemesterJumpButton semester={nextSemester} direction="next" onSelect={glideToSemester} />
            </div>
          )}
          <CalendarViewSwitcher view={view} setView={setView} />
        </div>
      </div>

      {hasSemesterJumps && (previousSemester || nextSemester) && (
        <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 sm:hidden">
          {previousSemester && (
            <SemesterJumpButton semester={previousSemester} direction="previous" onSelect={glideToSemester} showName />
          )}
          {nextSemester && (
            <div className="ml-auto">
              <SemesterJumpButton semester={nextSemester} direction="next" onSelect={glideToSemester} showName />
            </div>
          )}
        </div>
      )}

      {unscheduled.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-line px-3 py-2 sm:px-4">
          <h3 className="shrink-0 text-caption font-medium text-ink-muted">Online / no set time</h3>
          <ul className="flex gap-1.5">
            {unscheduled.map(({ course, meetings }) => (
              <li key={course.id}>
                <button
                  type="button"
                  onClick={() => onSelectCourse(course)}
                  className="pressable whitespace-nowrap rounded-full bg-fill px-3 py-1 text-caption font-medium text-ink-soft hover:bg-fill-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {courseLabel(course)} · {unscheduledLabel(meetings)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <CalendarGrid
        view={view}
        courses={semesterCourses}
        now={now}
        getCourseColor={getCourseColor}
        selectedCourse={selectedCourse}
        setSelectedCourse={onSelectCourse}
        jumpRequest={jumpRequest}
        onVisibleRangeChange={handleVisibleRangeChange}
        showConflictHighlights={showConflictHighlights}
        showFullDay={showFullDay}
      />
      {shortcut && isScrollIdle && (
        <CalendarShortcut shortcut={shortcut} onToday={() => requestJump(now, true)} onSemester={glideToSemester} />
      )}
    </section>
  )
}
