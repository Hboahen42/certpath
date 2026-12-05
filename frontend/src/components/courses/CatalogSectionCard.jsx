import { useId, useState } from 'react'
import { AlertTriangle, Check, Clock, Info, Loader2, Plus, User } from 'lucide-react'
import { courseFromCatalogSection } from '../../features/schedule/mappers'
import { conflictsWith } from '../../features/schedule/scheduleStats'
import { formatCourseCode, formatMeetingDates, formatMeetingDays, getDisplayMeetings, getInstructors } from '../../features/schedule/courseModel'
import { catalogMeetingLines } from '../../features/schedule/catalogDisplay'
import { advisorApprovalNote, creditLoad } from '../../features/schedule/creditLoad'

/**
 * One SEMO section in the catalog list: code + section number, title, meeting lines ("MW, 12:30pm - 1:45pm"),
 * instructor, and an Add button. The info button shows the CRN, credits, room and dates.
 *   state          'adding' | 'added' | an error message for this section, or undefined
 *   alreadyPlanned the course is already in the semester ("In plan" instead of Add)
 *   courses        the semester's planned courses, for overlap and credit-load notes
 */
export default function CatalogSectionCard({ course, section, semester, courses, state, alreadyPlanned, onAdd }) {
  const [showDetails, setShowDetails] = useState(false)
  const detailsId = useId()
  const candidate = courseFromCatalogSection(course, section, semester.id)
  const clashes = conflictsWith(candidate, courses)
  const isAdded = state === 'added'
  const isAdding = state === 'adding'
  const error = state && !isAdded && !isAdding ? state : null
  const code = formatCourseCode(course.courseCode)
  const label = `${code} section ${section.section}`
  const instructors = getInstructors(candidate)
  const load = creditLoad(semester, courses, section.credits)
  const needsApproval = load.status === 'approval' && Number(section.credits) > 0
  const locations = [...new Set(section.meetings.map(meeting => meeting.location?.trim()).filter(Boolean))]
  const rooms = locations.filter(location => location.toUpperCase() !== 'WEB')
  const hasOnlineLocation = locations.some(location => location.toUpperCase() === 'WEB')
  const roomLabel = rooms.join(', ') || (hasOnlineLocation ? 'Online' : 'Not listed')
  const datedMeeting = getDisplayMeetings(section).find(meeting => meeting.startDate)

  return (
    <li className="rounded-card border border-line bg-surface px-4 py-3.5" data-section-id={section.sectionId} data-section={section.section}>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="text-headline">
              <span className="font-bold text-ink">{code}</span>{' '}
              <span className="font-normal text-ink-faint">{section.section}</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowDetails(shown => !shown)}
              aria-expanded={showDetails}
              aria-controls={detailsId}
              aria-label={`Details for ${label}`}
              className="pressable flex h-6 w-6 items-center justify-center rounded-full text-accent hover:bg-accent-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Info size={16} aria-hidden="true" />
            </button>
          </div>
          <p className="break-words text-body text-ink">{course.title}</p>

          <ul className="mt-2 space-y-1 text-footnote font-medium text-ink">
            {catalogMeetingLines(section).map(line => (
              <li key={line} className="flex items-center gap-1.5">
                <Clock size={14} aria-hidden="true" className="shrink-0 text-ink-muted" />
                {line}
              </li>
            ))}
          </ul>
          {instructors.length > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-footnote text-accent">
              <User size={14} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{instructors.join(', ')}</span>
            </p>
          )}

          <dl id={detailsId} hidden={!showDetails} className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-footnote">
            <dt className="text-ink-muted">CRN</dt>
            <dd className="text-ink">{section.crn ?? '—'}</dd>
            <dt className="text-ink-muted">Credits</dt>
            <dd className="text-ink">{section.credits ?? '—'}</dd>
            <dt className="text-ink-muted">Room</dt>
            <dd className="min-w-0 break-words text-ink">{roomLabel}</dd>
            {datedMeeting && (
              <>
                <dt className="text-ink-muted">Dates</dt>
                <dd className="text-ink">{formatMeetingDates(datedMeeting)}</dd>
              </>
            )}
          </dl>

          {clashes.length > 0 && !isAdded && (
            <p className="mt-1.5 flex items-start gap-1.5 text-footnote text-danger">
              <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
              Overlaps {clashes.map(({ course: other, days }) => `${formatCourseCode(other.courseCode)} (${formatMeetingDays({ days: days.join('') }, { short: true })})`).join(', ')}
            </p>
          )}
          {needsApproval && !isAdded && !alreadyPlanned && !error && (
            <p className="mt-1.5 flex items-start gap-1.5 text-footnote text-ink-muted">
              <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
              Brings {semester.name} to {load.total} credit hours. {advisorApprovalNote(load.limits)}.
            </p>
          )}
          {error && <p role="alert" className="mt-1.5 text-footnote text-danger">{error}</p>}
        </div>

        {isAdded ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-4 py-1.5 text-footnote font-semibold text-success">
            <Check size={14} aria-hidden="true" /> Added
          </span>
        ) : alreadyPlanned ? (
          <span className="shrink-0 rounded-full bg-fill px-4 py-1.5 text-footnote font-medium text-ink-muted" title={`${code} is already in this semester`}>
            In plan
          </span>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            disabled={isAdding}
            aria-label={`Add ${label}`}
            className={`pressable inline-flex shrink-0 items-center gap-1 rounded-full px-5 py-1.5 text-footnote font-semibold disabled:opacity-60 ${
              clashes.length > 0 ? 'bg-danger-soft text-danger hover:bg-danger/15' : 'bg-accent-soft text-accent hover:bg-accent/15'
            }`}
          >
            {isAdding ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : clashes.length > 0 && <Plus size={14} aria-hidden="true" />}
            {clashes.length > 0 ? 'Add anyway' : 'Add'}
          </button>
        )}
      </div>
    </li>
  )
}
