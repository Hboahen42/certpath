import { useId, useState } from 'react'
import { Loader2, X } from 'lucide-react'
import Sheet from '../ui/Sheet'
import SegmentedControl from '../ui/SegmentedControl'
import { useCatalogTerms } from '../../hooks/useCatalogTerms'
import {
  SEMESTER_SEASONS,
  findCatalogTerm,
  hasSemesterForTerm,
  semesterName,
  semesterYearOptions,
  suggestNextSemester,
} from '../../features/schedule/semesterManager'

const SEASON_OPTIONS = SEMESTER_SEASONS.map(season => ({ id: season, label: season }))

/**
 * Add semester: pick a season and a year; the semester is named "Fall 2027" and linked to SEMO's term for
 * it when the catalog has one (otherwise it can be linked later from Add class).
 *   onSave     ({ season, year, termCode }) => Promise<{ error }>; the sheet stays open with the message on failure.
 *   semester   A legacy semester without a term ("My plan"): the sheet becomes "Set term" for it.
 *   today      Date used for the year list and the suggested term.
 * Mount it with a new `key` each time it opens so the suggestion is fresh.
 */
export default function AddSemesterModal({ isOpen, onClose, onSave, existingSemesters = [], semester = null, today = new Date() }) {
  const [term, setTerm] = useState(() => suggestNextSemester(existingSemesters, today))
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const { terms, status: termStatus } = useCatalogTerms(isOpen)
  const statusId = useId()

  const name = semesterName(term.season, term.year)
  const catalogTerm = findCatalogTerm(terms, term.season, term.year)
  const isDuplicate = hasSemesterForTerm(existingSemesters, term.season, term.year, semester?.id ?? null)
  const isChecking = termStatus === 'loading' || termStatus === 'idle'

  const pick = (changes) => {
    setTerm(previous => ({ ...previous, ...changes }))
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSaving || isDuplicate || isChecking) return
    setError('')
    setIsSaving(true)
    const { error: saveError } = (await onSave({ ...term, termCode: catalogTerm?.termCode ?? null })) ?? {}
    setIsSaving(false)
    if (saveError) setError(saveError)
  }

  let status
  if (isDuplicate) status = <span className="text-danger">You already have {name}.</span>
  else if (isChecking) status = "Checking SEMO's class schedule…"
  else if (termStatus === 'error') status = "Couldn't check SEMO's class schedule. You can link the term later from Add class."
  else if (catalogTerm) status = `SEMO's ${name} class schedule is in CertPath (${catalogTerm.sections} sections). It will be linked so you can search it.`
  else status = `SEMO's ${name} schedule isn't in CertPath yet. You can add classes by hand now and link the term later.`

  const title = semester ? `Set term for ${semester.name}` : 'Add semester'

  return (
    <Sheet isOpen={isOpen} onClose={onClose} labelledBy="add-semester-title">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 id="add-semester-title" className="min-w-0 truncate text-title text-ink">{title}</h2>
        <button type="button" onClick={onClose} className="app-icon-button" aria-label="Close">
          <X size={17} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <span className="app-label" aria-hidden="true">Season</span>
          <SegmentedControl
            options={SEASON_OPTIONS}
            value={term.season}
            onChange={season => pick({ season })}
            ariaLabel="Season"
            size="md"
          />
        </div>

        <div>
          <label htmlFor="semester-year" className="app-label">Year</label>
          <select
            id="semester-year"
            value={term.year}
            onChange={event => pick({ year: Number(event.target.value) })}
            aria-describedby={statusId}
            className="app-field"
            data-autofocus
          >
            {semesterYearOptions(today).map(year => <option key={year} value={year}>{year}</option>)}
          </select>
        </div>

        <p id={statusId} aria-live="polite" className="rounded-row bg-fill px-3 py-2.5 text-footnote text-ink-muted">
          {isChecking && <Loader2 size={13} className="mr-1.5 inline animate-spin align-[-2px]" aria-hidden="true" />}
          {status}
        </p>

        {semester && (
          <p className="text-footnote text-ink-muted">
            {semester.name} will be renamed {name}. Its classes stay as they are.
          </p>
        )}

        {error && (
          <div role="alert" className="rounded-row border border-danger/20 bg-danger-soft p-3 text-footnote text-danger">
            {error}
          </div>
        )}

        <div className="flex gap-2 border-t border-line pt-4">
          <button type="button" onClick={onClose} className="app-button-secondary flex-1">
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving || isDuplicate || isChecking}
            className="app-button-primary flex-1 disabled:opacity-60"
          >
            {isSaving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {semester ? 'Save' : `Add ${name}`}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
