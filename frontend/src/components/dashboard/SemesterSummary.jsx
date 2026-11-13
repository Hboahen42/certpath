import { useMemo } from 'react'
import { CalendarPlus, Clock, Info, MapPin } from 'lucide-react'
import ProgressRing from '../ui/ProgressRing'
import { formatHours, formatMinutesUntil, formatTimeRange12h } from '../../lib/time'
import { getNextClass, getSemesterSummary } from '../../features/schedule/scheduleStats'
import { advisorApprovalNote, creditLoad } from '../../features/schedule/creditLoad'

// The ring fills toward SEMO's normal maximum for the term (18 fall/spring, 9 summer; creditLoad.js).
// Semesters without a season (custom names) have no limits, so they use the fall/spring value.
const FALLBACK_CREDIT_TARGET = 18

function Stat({ value, label }) {
  return (
    <div className="min-w-0">
      <p className="text-title tabular-nums text-ink">{value}</p>
      <p className="truncate text-caption text-ink-muted">{label}</p>
    </div>
  )
}

/**
 * Semester at a glance: credits (ring toward a full load), class count, scheduled hours per week,
 * and the next class today. Shows an empty state with an "Add class" action when there are no courses.
 * Notes a load above SEMO's normal maximum for the semester's season (creditLoad.js).
 */
export default function SemesterSummary({ courses, now, onAddClass, semester = null }) {
  const summary = useMemo(() => getSemesterSummary(courses), [courses])
  const load = useMemo(() => creditLoad(semester, courses), [semester, courses])
  const creditTarget = load.limits?.normal ?? FALLBACK_CREDIT_TARGET
  const nextClass = useMemo(() => getNextClass(courses, now), [courses, now])

  if (summary.classCount === 0) {
    return (
      <section
        aria-label="Semester summary"
        className="flex items-center justify-between gap-4 rounded-card border border-line bg-surface p-4 shadow-sm"
      >
        <div className="min-w-0">
          <h2 className="text-headline text-ink">No classes yet</h2>
          <p className="mt-0.5 text-footnote text-ink-muted">Add your first class to see your week take shape.</p>
        </div>
        <button type="button" onClick={onAddClass} className="app-button-primary shrink-0">
          <CalendarPlus size={16} />
          Add class
        </button>
      </section>
    )
  }

  const { course, meeting, minutesUntil } = nextClass ?? {}

  return (
    <section
      aria-label="Semester summary"
      className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-3 shadow-sm sm:gap-3 sm:p-4 lg:flex-row lg:items-center lg:gap-6"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-4 sm:gap-8">
          <div className="flex items-center gap-3">
            <ProgressRing
              value={summary.credits / creditTarget}
              label={`${summary.credits} of ${creditTarget} credits`}
              size={44}
            />
            <Stat value={summary.credits} label={`of ${creditTarget} credits`} />
          </div>
          <Stat value={summary.classCount} label={summary.classCount === 1 ? 'class' : 'classes'} />
          <Stat value={formatHours(summary.weeklyMinutes)} label="hrs / week" />
        </div>
        {load.status === 'approval' && (
          <p className="mt-2 flex items-start gap-1.5 text-footnote text-ink-muted">
            <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
            {advisorApprovalNote(load.limits)}.
          </p>
        )}
        {load.status === 'over' && (
          <p className="mt-2 flex items-start gap-1.5 text-footnote text-danger">
            <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
            Over SEMO&apos;s {load.limits.max}-credit maximum for this term.
          </p>
        )}
      </div>

      {nextClass && (
        <div className="flex min-w-0 items-center gap-3 border-t border-line pt-2.5 sm:pt-3 lg:ml-auto lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-row bg-accent-soft text-accent sm:flex">
            <Clock size={17} strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-footnote text-ink-muted">
              Next up <span className="font-semibold text-accent">{formatMinutesUntil(minutesUntil)}</span>
            </p>
            <p className="truncate text-body font-semibold text-ink">
              {course.courseCode} · {course.title}
            </p>
            <p className="flex items-center gap-1.5 truncate text-footnote text-ink-muted">
              <span className="tabular-nums">{formatTimeRange12h(meeting.startTime, meeting.endTime)}</span>
              {meeting.location && (
                <>
                  <MapPin size={12} className="shrink-0" />
                  <span className="truncate">{meeting.location}</span>
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
