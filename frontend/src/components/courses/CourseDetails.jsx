import { Fragment, useState } from 'react'
import { CalendarDays, CalendarRange, Clock, Coins, Hash, Home, Layers, Pencil, User, X } from 'lucide-react'
import Sheet from '../ui/Sheet'
import ConfirmSheet from '../ui/ConfirmSheet'
import { formatFullTimeRange12h } from '../../lib/time'
import { formatCompactDays } from '../../features/schedule/catalogDisplay'
import {
  courseLabel,
  formatMeetingDates,
  getDisplayMeetings,
  getInstructors,
  isScheduledMeeting,
} from '../../features/schedule/courseModel'

/** One icon row: icon on the left, a main line and an optional quieter line under it. */
function Row({ icon: Icon, children, detail = null, label }) {
  return (
    <li className="flex gap-4 py-3">
      <Icon size={20} strokeWidth={1.8} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" />
      <div className="min-w-0 flex-1">
        {label && <span className="sr-only">{label}: </span>}
        <p className="text-body text-ink">{children}</p>
        {detail && <p className="mt-0.5 text-footnote text-ink-muted">{detail}</p>}
      </div>
    </li>
  )
}

const meetingTypes = (meetings) => [...new Set(meetings.map(meeting => meeting.type).filter(Boolean))]

/**
 * Course details sheet, laid out as icon rows (time, room, instructor, credits, CRN...).
 *   colorClass  The course's colour classes (features/schedule/courseColors.js): the swatch next to the
 *               title matches the course's calendar blocks.
 *   onEdit      (course) => void. Shown only for manually added classes; a catalog section's times come
 *               from SEMO, so it can only be removed (and another section added).
 */
export default function CourseDetails({ course, semesterName = null, colorClass = '', isOpen, onClose, onDelete, onEdit }) {
  // The page clears `course` as soon as the sheet closes; keep showing the last one while the
  // exit animation plays.
  const [shown, setShown] = useState({ course, semesterName, colorClass })
  const [isConfirming, setIsConfirming] = useState(false)

  if (course && (course !== shown.course || semesterName !== shown.semesterName || colorClass !== shown.colorClass)) {
    setShown({ course, semesterName, colorClass })
  }
  if (!course && isConfirming) setIsConfirming(false)

  const current = shown.course
  const meetings = getDisplayMeetings(current)
  const instructors = getInstructors(current)
  const types = meetingTypes(meetings)
  const label = current ? courseLabel(current) : ''

  return (
    <Sheet isOpen={isOpen && Boolean(course)} onClose={onClose} labelledBy="course-details-title">
      {current && (
        <>
          <div className="mb-2 flex items-start gap-3.5">
            <div className="min-w-0 flex-1">
              <h2 id="course-details-title" className="text-title text-ink">{label}</h2>
              <p className="mt-0.5 text-body text-ink-muted">{current.title}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="app-icon-button shrink-0">
              <X size={17} />
            </button>
          </div>

          <ul className="divide-y divide-line" aria-label={`${label} details`}>
            {meetings.length === 0 && <Row icon={Clock} label="Meets">Online / no set time</Row>}
            {meetings.map(meeting => {
              const dates = formatMeetingDates(meeting)
              const isScheduled = isScheduledMeeting(meeting)
              return (
                <Fragment key={meeting.id}>
                  <Row icon={Clock} label={isScheduled ? 'Time' : 'Meets'}>
                    {isScheduled
                      ? <>{formatCompactDays(meeting.days)}: <span className="tabular-nums">{formatFullTimeRange12h(meeting.startTime, meeting.endTime)}</span></>
                      : 'Online / no set time'}
                  </Row>
                  {dates && <Row icon={CalendarRange} label="Dates">{dates}</Row>}
                  {meeting.location && <Row icon={Home} label="Location">{meeting.location}</Row>}
                </Fragment>
              )
            })}
            {instructors.length > 0 && (
              <Row icon={User} label={instructors.length > 1 ? 'Instructors' : 'Instructor'}>{instructors.join(', ')}</Row>
            )}
            <Row icon={Coins} label="Credits">
              {current.credits > 0 ? `${current.credits} ${current.credits === 1 ? 'credit' : 'credits'}` : 'Credits not set'}
            </Row>
            {current.crn && (
              <Row icon={Hash} label="CRN" detail={current.section ? `Section ${current.section}` : null}>
                <span className="tabular-nums">CRN {current.crn}</span>
              </Row>
            )}
            {types.length > 0 && <Row icon={Layers} label="Type">{types.join(', ')}</Row>}
            {shown.semesterName && <Row icon={CalendarDays} label="Semester">{shown.semesterName}</Row>}
          </ul>

          {current.crn && (
            <p className="mt-2 text-caption text-ink-muted">
              This is planning and tracking purposes only. You still need to register for this class through SEMO&apos;s official registration system.
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {onEdit && current.sectionId == null && (
              <button
                type="button"
                onClick={() => onEdit(current)}
                className="pressable inline-flex items-center gap-1.5 rounded-full bg-fill px-6 py-2.5 text-body font-semibold text-ink hover:bg-fill/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Pencil size={16} aria-hidden="true" />
                Edit class
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsConfirming(true)}
              className="pressable rounded-full bg-danger-soft px-6 py-2.5 text-body font-semibold text-danger hover:bg-danger/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
            >
              Remove class
            </button>
          </div>

          <ConfirmSheet
            isOpen={isConfirming}
            title={`Remove ${label}?`}
            message={`${current.title} will be taken out of ${shown.semesterName ?? 'this semester'}. You can add it again any time.`}
            confirmLabel="Remove"
            onCancel={() => setIsConfirming(false)}
            onConfirm={() => {
              setIsConfirming(false)
              onDelete(current.id)
            }}
          />
        </>
      )}
    </Sheet>
  )
}
