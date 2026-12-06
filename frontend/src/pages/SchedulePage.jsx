import { useState, useCallback, useMemo } from 'react'
import { CalendarPlus, X } from 'lucide-react'
import Calendar from '../components/calendar/Calendar'
import SemesterSelector from '../components/semesters/SemesterSelector'
import AddSemesterModal from '../components/semesters/AddSemesterModal'
import AddClassModal from '../components/courses/AddClassModal'
import CourseDetails from '../components/courses/CourseDetails'
import ConfirmSheet from '../components/ui/ConfirmSheet'
import FloatingAddButton from '../components/FloatingAddButton'
import Greeting from '../components/dashboard/Greeting'
import SemesterSummary from '../components/dashboard/SemesterSummary'
import ScheduleSkeleton from '../components/dashboard/ScheduleSkeleton'
import { ErrorScreen } from '../components/ui/StatusScreen'
import { useNow } from '../hooks/useNow'
import { useConflictHighlights } from '../hooks/useConflictHighlights'
import { readFullDay } from '../features/settings/preferences'
import { useAuth } from '../hooks/useAuth'
import { useSemesters } from '../hooks/useSemesters'
import { usePlannedCourses } from '../hooks/usePlannedCourses'
import { useCatalogTerms } from '../hooks/useCatalogTerms'
import { getCourseColor } from '../features/schedule/courseColors'
import { mapPlanError } from '../features/schedule/planErrors'
import {
  deleteSemesterMessage,
  orderSemesters,
  pickDefaultSemester,
  withTermDates,
} from '../features/schedule/semesterManager'
import { getBrowserStorage } from '../features/greeting/greetingSession'

const SELECTED_SEMESTER_KEY = 'certpath.schedule.semester'

function readSelectedSemester() {
  try {
    const value = getBrowserStorage('localStorage')?.getItem(SELECTED_SEMESTER_KEY)
    return value ? Number(value) : null
  } catch {
    return null
  }
}

function rememberSelectedSemester(id) {
  try {
    getBrowserStorage('localStorage')?.setItem(SELECTED_SEMESTER_KEY, String(id))
  } catch {
    // Not remembered across reloads; the newest semester is shown instead.
  }
}

/**
 * Schedule: the student's semesters and planned courses from Supabase (RLS: only their own).
 * States: loading skeleton -> error with retry | "set up your first semester" | greeting + summary + calendar.
 * The greeting mounts only after courses have loaded, because it picks this session's line from them.
 */
export default function SchedulePage() {
  const { firstName } = useAuth()
  const plan = useSemesters()
  const planned = usePlannedCourses()
  const [chosenSemester, setChosenSemester] = useState(readSelectedSemester)
  const [selectedCourse, setSelectedCourse] = useState(null)
  // Add semester / Set term sheet. `key` remounts it on every open (fresh suggestion); `target` is the legacy
  // semester getting a term, or null to add a new one. Kept after closing for the exit animation.
  const [semesterSheet, setSemesterSheet] = useState({ isOpen: false, key: 0, target: null })
  const [showAddClass, setShowAddClass] = useState(false)
  // The saved manual class open in the Add class sheet's edit mode, or null to add a new one.
  const [editingCourse, setEditingCourse] = useState(null)
  // Delete-semester confirmation. The details stay after closing so the sheet's exit animation
  // still shows the right text.
  const [semesterToDelete, setSemesterToDelete] = useState({ isOpen: false, id: null, name: '', classCount: 0 })
  const closeDeleteSemester = () => setSemesterToDelete(previous => ({ ...previous, isOpen: false }))
  const [addClassKey, setAddClassKey] = useState(0)
  const [pageError, setPageError] = useState(null)
  const now = useNow()
  const [showConflictHighlights, toggleConflictHighlights] = useConflictHighlights()
  // Settings > Calendar, read once per visit to this page.
  const [showFullDay] = useState(() => readFullDay(getBrowserStorage('localStorage')))

  const { courses } = planned
  // SEMO's terms give linked semesters their real dates. If they can't be loaded, season months are used.
  const { terms } = useCatalogTerms(plan.status === 'ready')
  // Date order everywhere (menu, calendar arrows); legacy semesters without dates last.
  const semesters = useMemo(
    () => orderSemesters(withTermDates(plan.semesters, terms), courses),
    [plan.semesters, terms, courses]
  )
  // The remembered semester if it still exists, else the one covering today / the next one (pickDefaultSemester).
  const selectedSemester = semesters.some(s => s.id === chosenSemester)
    ? chosenSemester
    : pickDefaultSemester(semesters, courses, now)
  const currentSemester = semesters.find(s => s.id === selectedSemester) ?? null

  const semesterCourses = useMemo(
    () => courses.filter(c => c.semester === selectedSemester),
    [courses, selectedSemester]
  )
  const selectedCourseSemesterName = semesters.find(s => s.id === selectedCourse?.semester)?.name ?? null

  const semesterCreditsById = useMemo(
    () => courses.reduce((totals, course) => {
      totals[course.semester] = (totals[course.semester] || 0) + (course.credits || 0)
      return totals
    }, {}),
    [courses]
  )

  const selectSemester = useCallback((id) => {
    setChosenSemester(id)
    rememberSelectedSemester(id)
  }, [])

  // Picking the semester that's already selected from the menu takes the calendar back to it (for example after
  // pressing Today moved the view outside that semester). Calendar watches this counter.
  const [semesterReturnRequest, setSemesterReturnRequest] = useState(0)

  const openAddClass = () => {
    setEditingCourse(null)
    setAddClassKey(key => key + 1)
    setShowAddClass(true)
  }

  // From Course Details: swap the details sheet for the class form, filled in.
  const openEditClass = (course) => {
    setSelectedCourse(null)
    setEditingCourse(course)
    setAddClassKey(key => key + 1)
    setShowAddClass(true)
  }

  // Saving into (or moving to) another semester shows that semester, so the class doesn't seem to vanish.
  const handleUpdateClass = async (course, semesterId) => {
    const { error } = await planned.update(editingCourse.id, { ...course, semesterId })
    if (error) return { error: mapPlanError(error) }
    if (semesterId !== selectedSemester) selectSemester(semesterId)
    setShowAddClass(false)
    return { error: null }
  }

  const openSemesterSheet = (target = null) => {
    setSemesterSheet(previous => ({ isOpen: true, key: previous.key + 1, target }))
  }
  const closeSemesterSheet = () => setSemesterSheet(previous => ({ ...previous, isOpen: false }))

  // Adds a semester for { season, year, termCode }, or gives the legacy target semester that term.
  const handleSaveSemester = async (fields) => {
    const { target } = semesterSheet
    const { data, error } = target ? await plan.assignTerm(target.id, fields) : await plan.create(fields)
    if (error) return { error: mapPlanError(error) }
    selectSemester(data.id)
    closeSemesterSheet()
    return { error: null }
  }

  const handleAddClass = async (course, semesterId = selectedSemester) => {
    const { error } = await planned.addManual(semesterId, course)
    if (error) return { error: mapPlanError(error) }
    if (semesterId !== selectedSemester) selectSemester(semesterId)
    setShowAddClass(false)
    return { error: null }
  }

  // Catalog sections: the sheet stays open so several can be added; errors are shown on the row.
  const handleAddSection = (course, section) => planned.addSection(selectedSemester, {
    sectionId: section.sectionId,
    courseCode: course.courseCode,
    title: course.title,
    credits: section.credits,
  })

  const handleLinkTerm = termCode => plan.setTerm(selectedSemester, termCode)

  const handleDeleteCourse = async (courseId) => {
    const course = courses.find(c => c.id === courseId)
    setSelectedCourse(null)
    const { error } = await planned.remove(courseId)
    if (error) setPageError(`Couldn't remove ${course?.courseCode ?? 'the class'}. ${mapPlanError(error)}`)
  }

  const askToDeleteSemester = (id) => {
    const semester = semesters.find(s => s.id === id)
    if (!semester) return
    setSemesterToDelete({ isOpen: true, id, name: semester.name, classCount: courses.filter(c => c.semester === id).length })
  }

  // The database deletes the semester's classes with it. If it was the selected semester, the page falls
  // back to pickDefaultSemester (see selectedSemester above), or to "set up your first semester".
  const handleDeleteSemester = async () => {
    const { id, name } = semesterToDelete
    closeDeleteSemester()
    const { error } = await plan.remove(id)
    if (error) {
      setPageError(`Couldn't delete ${name}. ${mapPlanError(error)}`)
      return
    }
    planned.forgetSemester(id)
    if (selectedCourse?.semester === id) setSelectedCourse(null)
  }

  if (plan.status === 'loading' || planned.status === 'loading') return <ScheduleSkeleton />
  if (plan.status === 'error' || planned.status === 'error') {
    return (
      <ErrorScreen
        title="Couldn't load your schedule"
        message={mapPlanError(plan.error ?? planned.error)}
        onRetry={() => { plan.reload(); planned.reload() }}
        inline
      />
    )
  }

  const hasSemesters = semesters.length > 0

  return (
    // Large screens: fixed layout, the calendar fills the space under the header.
    // compact (phones / short windows): the whole page scrolls and the calendar gets a near-full-screen
    // height, so the greeting and summary scroll away instead of squeezing the grid.
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-canvas compact:overflow-y-auto">
      {/* Header */}
      <div className="shrink-0 space-y-4 bg-canvas px-4 pb-2 pt-4 compact:space-y-3 sm:px-5 md:px-6">
        {pageError && (
          <div role="alert" className="flex items-start gap-3 rounded-row border border-danger/20 bg-danger-soft px-3 py-2.5 text-footnote text-danger">
            <p className="flex-1">{pageError}</p>
            <button type="button" onClick={() => setPageError(null)} aria-label="Dismiss" className="-m-1 rounded-full p-1 hover:bg-danger/10">
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* The semester selector shares the headline's line on every screen size. */}
        <Greeting
          firstName={firstName}
          ignoreConflicts={!showConflictHighlights}
          courses={semesterCourses}
          now={now}
          trailing={hasSemesters && (
            <SemesterSelector
              semesters={semesters}
              selectedSemester={selectedSemester}
              semesterCreditsById={semesterCreditsById}
              onSelectSemester={(id) => (id === selectedSemester ? setSemesterReturnRequest(count => count + 1) : selectSemester(id))}
              onAddSemester={() => openSemesterSheet()}
              onDeleteSemester={askToDeleteSemester}
            />
          )}
        />

        {/* Legacy semester ("My plan"): without a term it has no place on the calendar's timeline. */}
        {currentSemester && !currentSemester.season && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-row border border-line bg-surface px-3 py-2.5 text-footnote text-ink-muted">
            <p className="min-w-0 flex-1">
              <span className="font-semibold text-ink">{currentSemester.name}</span> has no term yet. Set its season and year to put it in order and link SEMO&apos;s class schedule.
            </p>
            <button type="button" onClick={() => openSemesterSheet(currentSemester)} className="app-button-secondary px-3 py-1.5 text-footnote">
              Set term
            </button>
          </div>
        )}

        {hasSemesters && <SemesterSummary courses={semesterCourses} semester={currentSemester} now={now} onAddClass={openAddClass} />}
      </div>

      {hasSemesters ? (
        <>
          {/* Calendar */}
          {/* compact height = viewport minus the top bar, tab bar and this wrapper's padding (~8rem). */}
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden px-4 pb-3 pt-2 compact:h-[calc(100dvh-8rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] compact:min-h-[26rem] compact:flex-none sm:px-5 md:px-6">
            <Calendar
              courses={courses}
              semesters={semesters}
              selectedSemester={selectedSemester}
              onAutoSelectSemester={selectSemester}
              onSelectSemester={selectSemester}
              showConflictHighlights={showConflictHighlights}
              onToggleConflictHighlights={toggleConflictHighlights}
              showFullDay={showFullDay}
              returnToSemesterRequest={semesterReturnRequest}
              selectedCourse={selectedCourse}
              onSelectCourse={setSelectedCourse}
              now={now}
            />
          </div>
          <FloatingAddButton onAddClass={openAddClass} />
        </>
      ) : (
        // Same card as Certifications' "add a key" card (KeyRequired), centered in the space under the greeting.
        // my-auto rather than justify-center: on short screens the card starts at the top and scrolls instead of
        // being clipped.
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 sm:px-6">
          <section
            aria-labelledby="first-semester-title"
            className="mx-auto my-auto flex w-full max-w-xl flex-col items-center gap-4 rounded-card border border-line bg-surface px-5 py-8 text-center shadow-sm sm:px-8"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <CalendarPlus size={26} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <h2 id="first-semester-title" className="text-title text-ink">Set up your first semester</h2>
            <p className="text-body text-ink-soft">
              Add a semester, then search SEMO&apos;s class schedule or enter classes by hand. Conflicts show up as you go.
            </p>
            <button type="button" onClick={() => openSemesterSheet()} className="app-button-primary mt-1 w-full">
              <CalendarPlus size={16} aria-hidden="true" />
              Add semester
            </button>
          </section>
        </div>
      )}

      {/* Modals */}
      <AddSemesterModal
        key={`semester-sheet-${semesterSheet.key}`}
        isOpen={semesterSheet.isOpen}
        onClose={closeSemesterSheet}
        onSave={handleSaveSemester}
        existingSemesters={semesters}
        semester={semesterSheet.target}
        today={now}
      />

      <AddClassModal
        key={`add-class-${addClassKey}`}
        isOpen={showAddClass}
        onClose={() => setShowAddClass(false)}
        onAdd={editingCourse ? handleUpdateClass : handleAddClass}
        editingCourse={editingCourse}
        onAddSection={handleAddSection}
        onLinkTerm={handleLinkTerm}
        semester={currentSemester}
        semesters={semesters}
        allCourses={courses}
        existingCourses={semesterCourses}
      />

      <CourseDetails
        course={selectedCourse}
        semesterName={selectedCourseSemesterName}
        colorClass={selectedCourse ? getCourseColor(selectedCourse.courseCode, courses) : ''}
        isOpen={!!selectedCourse}
        onClose={() => setSelectedCourse(null)}
        onDelete={handleDeleteCourse}
        onEdit={openEditClass}
      />

      <ConfirmSheet
        isOpen={semesterToDelete.isOpen}
        title={`Delete ${semesterToDelete.name}?`}
        message={deleteSemesterMessage(semesterToDelete.name, semesterToDelete.classCount)}
        confirmLabel="Delete semester"
        onCancel={closeDeleteSemester}
        onConfirm={handleDeleteSemester}
      />
    </div>
  )
}
