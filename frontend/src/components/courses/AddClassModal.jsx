import { useRef, useState } from 'react'
import { CalendarDays, Loader2, Plus, X } from 'lucide-react'
import CatalogSearch from './CatalogSearch'
import FormAlert from '../auth/FormAlert'
import Sheet from '../ui/Sheet'
import SegmentedControl from '../ui/SegmentedControl'
import MeetingFields from './MeetingFields'
import { FIELD_ERROR, GROUP, ROW, ROW_DATE_INPUT, ROW_INPUT, ROW_LABEL } from './formStyles'
import {
  buildCourseFromForm,
  createEmptyForm,
  createEmptyMeeting,
  formFromCourse,
  getFirstErrorKey,
  meetingErrorKey,
  validateClassForm,
} from '../../features/schedule/classForm'
import { semesterForClass } from '../../features/schedule/semesterManager'
import { advisorApprovalNote, creditLimitReachedMessage, creditLoad } from '../../features/schedule/creditLoad'

const TABS = [
  { id: 'manual', label: 'Manual Entry' },
  { id: 'search', label: 'Search Catalog' },
]
const MAX_MEETINGS = 4

// The element to focus for each error key (see validateClassForm).
const fieldIdForError = (key) => {
  if (key === 'dates') return 'endDate'
  if (!key.startsWith('meetings.')) return key
  const [, index, field] = key.split('.')
  return field === 'days' ? `meeting-${index}-day-1` : `meeting-${index}-start`
}

const withoutKeys = (object, keys) => Object.fromEntries(
  Object.entries(object).filter(([key]) => !keys.includes(key))
)

/**
 * Add class sheet: "Search catalog" (SEMO sections, default once the semester is linked to a term) or
 * "Manual entry". Give it a new `key` each time it opens so it starts fresh on the right tab.
 *   onAdd         (course, semesterId) => Promise<{ error }> for manual entry; the form is kept if saving fails.
 *                 semesterId is where the class goes (see semesters below).
 *   onAddSection  (catalogCourse, section) => Promise<{ error }>
 *   onLinkTerm    (termCode) => Promise<{ error }>
 *   semesters     All the student's semesters (with term dates, see withTermDates) and allCourses all their
 *                 classes. A class whose dates fall in another semester is saved there automatically
 *                 (semesterForClass); the save button says where ("Add to Fall 2026") and a note says why.
 *   editingCourse A saved manual course: the sheet becomes "Edit class" with the manual form filled in (no
 *                 tabs); submitting calls onAdd with the edited course. Changing its dates to another
 *                 semester's moves it there. The course itself is left out of the duplicate and credit checks.
 */
export default function AddClassModal({
  isOpen, onClose, onAdd, onAddSection, onLinkTerm, semester = null, semesters = [], allCourses = null,
  existingCourses = [], editingCourse = null,
}) {
  const isEditing = Boolean(editingCourse)
  // The semester the class would stay in: the selected one, or (editing) its own.
  const home = (isEditing ? semesters.find(entry => entry.id === editingCourse.semester) : null) ?? semester
  const coursesIn = id => (allCourses ?? existingCourses)
    .filter(course => (allCourses ? course.semester === id : true) && course.id !== editingCourse?.id)
  const [tab, setTab] = useState(() => (!isEditing && semester?.termCode ? 'search' : 'manual'))
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [form, setForm] = useState(() => (isEditing ? formFromCourse(editingCourse) : createEmptyForm()))
  const [errors, setErrors] = useState({})
  // Keys 0..n-1 are taken by the meetings already in the form.
  const nextMeetingKeyRef = useRef(isEditing ? Math.max(1, editingCourse.meetings?.length ?? 0) : 1)
  const placement = semesterForClass(form, semesters, home)
  const destination = placement.semester
  let datesNote = null
  if (placement.moved) {
    datesNote = `These dates are in ${destination.name}, so the class will be ${isEditing ? 'moved' : 'added'} there.`
  } else if (placement.unmatched) {
    datesNote = `These dates aren't in any of your semesters, so the class will stay in ${home.name}.`
  }
  const datesDescribedBy = errors.dates ? 'dates-error' : datesNote ? 'dates-note' : 'dates-hint'
  // Over SEMO's normal load (but within the max): allowed, with a note while typing.
  const load = creditLoad(destination, coursesIn(destination?.id), form.credits)
  const creditsNote = load.status === 'approval' && Number(form.credits) > 0
    ? `${destination.name} would have ${load.total} credit hours. ${advisorApprovalNote(load.limits)}.`
    : null
  const limitReached = !isEditing && home ? creditLimitReachedMessage(home, coursesIn(home.id)) : null

  const setField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
    // Both date fields share one error ("dates").
    const errorKey = field === 'startDate' || field === 'endDate' ? 'dates' : field
    setErrors(previous => withoutKeys(previous, [errorKey]))
  }

  const updateMeeting = (index, meeting) => {
    setForm(previous => ({
      ...previous,
      meetings: previous.meetings.map((current, i) => (i === index ? meeting : current)),
    }))
    setErrors(previous => withoutKeys(previous, [meetingErrorKey(index, 'days'), meetingErrorKey(index, 'time')]))
  }

  const addMeeting = () => {
    const key = nextMeetingKeyRef.current
    nextMeetingKeyRef.current += 1
    setForm(previous => ({ ...previous, meetings: [...previous.meetings, createEmptyMeeting(key)] }))
  }

  const removeMeeting = (index) => {
    setForm(previous => ({ ...previous, meetings: previous.meetings.filter((_, i) => i !== index) }))
    // Meeting errors are keyed by position, which just shifted.
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith('meetings.'))))
  }

  // Validates against the classes already in the semester it's saved into, then saves.
  const save = async (semesterId) => {
    if (isSaving) return
    setSaveError(null)
    const target = semesters.find(entry => entry.id === semesterId) ?? home
    const found = validateClassForm(form, coursesIn(semesterId), target)
    const firstErrorKey = getFirstErrorKey(found, form.meetings.length)

    if (firstErrorKey) {
      setErrors(found)
      document.getElementById(fieldIdForError(firstErrorKey))?.focus()
      return
    }

    setIsSaving(true)
    const { error } = (await onAdd(buildCourseFromForm(form), semesterId)) ?? {}
    setIsSaving(false)
    if (error) {
      setSaveError(error)
      return
    }
    // When editing, the page closes the sheet; keep the saved values on screen while it animates out.
    if (!isEditing) setForm(createEmptyForm())
    setErrors({})
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    save(destination?.id ?? null)
  }

  let submitLabel = isEditing ? 'Save changes' : 'Add class'
  if (placement.moved) submitLabel = isEditing ? `Save to ${destination.name}` : `Add to ${destination.name}`

  const describedBy = (field) => (errors[field] ? `${field}-error` : undefined)

  return (
    // On the catalog tab only the class list scrolls, so the search box stays in reach.
    <Sheet isOpen={isOpen} onClose={onClose} labelledBy="add-class-title" scrollContent={tab !== 'search'}>
      <div className="mb-5 flex items-center justify-between">
        <h2 id="add-class-title" className="text-title text-ink">{isEditing ? 'Edit class' : 'Add class'}</h2>
        <button type="button" onClick={onClose} className="app-icon-button" aria-label="Close">
          <X size={17} />
        </button>
      </div>

      {!isEditing && (
        <SegmentedControl
          variant="tabs"
          idPrefix="add-class"
          size="md"
          ariaLabel="Add class method"
          options={TABS}
          value={tab}
          onChange={(id) => { setTab(id); setErrors({}) }}
          className="mb-5"
        />
      )}

      {limitReached && (
        <div className="mb-5">
          <FormAlert tone="info">{limitReached}. Remove a class to add another with credits.</FormAlert>
        </div>
      )}

      {tab === 'manual' && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-5"
          // Without tabs (editing) the form is labelled by the sheet title instead of a tab.
          {...(isEditing
            ? { 'aria-labelledby': 'add-class-title' }
            : { role: 'tabpanel', id: 'add-class-panel-manual', 'aria-labelledby': 'add-class-tab-manual' })}
        >
          <div className="space-y-2">
            <div className={GROUP}>
              <div className={ROW}>
                <label htmlFor="courseCode" className={ROW_LABEL}>Course code</label>
                <input
                  id="courseCode"
                  type="text"
                  value={form.courseCode}
                  onChange={event => setField('courseCode', event.target.value.toUpperCase())}
                  placeholder="CS445"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={10}
                  aria-invalid={Boolean(errors.courseCode)}
                  aria-describedby={errors.courseCode ? 'courseCode-error' : 'courseCode-hint'}
                  className={ROW_INPUT}
                  data-autofocus
                />
              </div>
              <div className={ROW}>
                <label htmlFor="title" className={ROW_LABEL}>Title</label>
                <input
                  id="title"
                  type="text"
                  value={form.title}
                  onChange={event => setField('title', event.target.value)}
                  placeholder="Data Structures"
                  maxLength={120}
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={describedBy('title')}
                  className={ROW_INPUT}
                />
              </div>
              <div className={ROW}>
                <label htmlFor="credits" className={ROW_LABEL}>Credits</label>
                <input
                  id="credits"
                  type="number"
                  inputMode="decimal"
                  value={form.credits}
                  onChange={event => setField('credits', event.target.value)}
                  placeholder="Optional"
                  step="0.5"
                  min="0"
                  aria-invalid={Boolean(errors.credits)}
                  aria-describedby={errors.credits ? 'credits-error' : creditsNote ? 'credits-note' : undefined}
                  className={ROW_INPUT}
                />
              </div>
            </div>
            {errors.courseCode
              ? <p id="courseCode-error" className={FIELD_ERROR}>{errors.courseCode}</p>
              : <p id="courseCode-hint" className="px-1 text-footnote text-ink-muted">2 letters + 3 numbers, like CS445</p>}
            {errors.title && <p id="title-error" className={FIELD_ERROR}>{errors.title}</p>}
            {errors.credits
              ? <p id="credits-error" className={FIELD_ERROR}>{errors.credits}</p>
              : creditsNote && <p id="credits-note" className="px-1 text-footnote text-ink-muted">{creditsNote}</p>}
          </div>

          <div role="group" aria-labelledby="class-dates-heading" className="space-y-2">
            <h3 id="class-dates-heading" className="px-1 text-footnote font-semibold text-ink-muted">Class dates</h3>
            <div className={GROUP}>
              <div className={ROW}>
                <label htmlFor="startDate" className={ROW_LABEL}>Starts on</label>
                <input
                  id="startDate"
                  type="date"
                  value={form.startDate}
                  max={form.endDate || undefined}
                  onChange={event => setField('startDate', event.target.value)}
                  aria-invalid={Boolean(errors.dates)}
                  aria-describedby={datesDescribedBy}
                  className={ROW_DATE_INPUT}
                />
              </div>
              <div className={ROW}>
                <label htmlFor="endDate" className={ROW_LABEL}>Ends on</label>
                <input
                  id="endDate"
                  type="date"
                  value={form.endDate}
                  min={form.startDate || undefined}
                  onChange={event => setField('endDate', event.target.value)}
                  aria-invalid={Boolean(errors.dates)}
                  aria-describedby={datesDescribedBy}
                  className={ROW_DATE_INPUT}
                />
              </div>
            </div>
            {errors.dates && <p id="dates-error" className={FIELD_ERROR}>{errors.dates}</p>}
            {!errors.dates && datesNote && (
              // Polite live region: the note appears as the dates are picked.
              <p id="dates-note" aria-live="polite" className="flex items-start gap-1.5 px-1 text-footnote text-ink-soft">
                <CalendarDays size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                {datesNote}
              </p>
            )}
            {!errors.dates && !datesNote && (
              <p id="dates-hint" className="px-1 text-footnote text-ink-muted">Optional. Leave empty if the class runs every week.</p>
            )}
          </div>

          {form.meetings.map((meeting, index) => (
            <MeetingFields
              key={meeting.key}
              meeting={meeting}
              index={index}
              total={form.meetings.length}
              errors={errors}
              onChange={updated => updateMeeting(index, updated)}
              onRemove={() => removeMeeting(index)}
            />
          ))}

          {form.meetings.length < MAX_MEETINGS && (
            <button
              type="button"
              onClick={addMeeting}
              className="pressable inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-body font-medium text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Plus size={16} aria-hidden="true" />
              Add another meeting time
            </button>
          )}

          <FormAlert>{saveError}</FormAlert>

          <div className="flex gap-2 border-t border-line pt-4">
            <button type="button" onClick={onClose} className="app-button-secondary flex-1">
              Cancel
            </button>
            <button type="submit" disabled={isSaving} className="app-button-primary flex-1 disabled:opacity-60">
              {isSaving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
              {isSaving ? 'Saving…' : submitLabel}
            </button>
          </div>
        </form>
      )}

      {tab === 'search' && (
        <div
          role="tabpanel"
          id="add-class-panel-search"
          aria-labelledby="add-class-tab-search"
          // Fills the rest of the sheet; scrolls only if a notice (e.g. linking a term) is taller than that.
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden"
        >
          <CatalogSearch
            semester={semester}
            courses={existingCourses}
            onAddSection={onAddSection}
            onLinkTerm={onLinkTerm}
          />
        </div>
      )}
    </Sheet>
  )
}
