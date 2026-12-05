import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Link2, Loader2, Search, X } from 'lucide-react'
import { useCatalogSearch } from '../../hooks/useCatalogSearch'
import { useCatalogTerms } from '../../hooks/useCatalogTerms'
import { flattenSections } from '../../features/schedule/catalogDisplay'
import CatalogSectionCard from './CatalogSectionCard'
import { mapPlanError } from '../../features/schedule/planErrors'
import { termMatchesSemester } from '../../features/schedule/semesterManager'
import { creditLimitError } from '../../features/schedule/creditLoad'

/*
 * "Search catalog" tab of Add class: scroll the term's SEMO sections or find one by code or title, and plan it.
 *   semester      { id, name, termCode } — search needs a linked SEMO term.
 *   courses       The semester's planned courses (for "In plan" and conflict warnings).
 *   onAddSection  (course, section) => Promise<{ error }>
 *   onLinkTerm    (termCode) => Promise<{ error }> — links (or, with null, unlinks) the semester's term.
 * Only terms matching the semester's name can be linked (no Spring sections in a Fall semester).
 * Planning a section never registers the student; the note under the results says so.
 */
export default function CatalogSearch({ semester, courses, onAddSection, onLinkTerm }) {
  const [justLinked, setJustLinked] = useState(false)
  const { terms, status } = useCatalogTerms(true)
  const linkTerm = async (termCode) => {
    const response = await onLinkTerm(termCode)
    if (!response?.error) setJustLinked(true)
    return response ?? {}
  }
  if (!semester?.termCode) return <LinkTermPrompt semester={semester} terms={terms} status={status} onLinkTerm={linkTerm} />
  // Semesters linked to the wrong term before this check existed.
  const linkedTerm = terms.find(term => term.termCode === semester.termCode)
  if (linkedTerm && !termMatchesSemester(linkedTerm, semester.name)) {
    return <TermMismatchNotice semester={semester} term={linkedTerm} onUnlink={() => onLinkTerm(null)} />
  }
  // After linking, the "Link term" button is gone; focus moves to the search box so keyboard and screen
  // reader users aren't dropped out of the sheet (Escape would stop working too).
  return <SearchPanel semester={semester} courses={courses} onAddSection={onAddSection} focusOnMount={justLinked} />
}

function LinkTermPrompt({ semester, terms: allTerms, status, onLinkTerm }) {
  const [termCode, setTermCode] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState(null)
  const terms = allTerms.filter(term => termMatchesSemester(term, semester?.name))
  const chosen = termCode || terms[0]?.termCode || ''

  const handleLink = async () => {
    setIsSaving(true)
    setError(null)
    const { error: linkError } = await onLinkTerm(chosen)
    setIsSaving(false)
    if (linkError) setError(mapPlanError(linkError))
  }

  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
        <Link2 size={20} aria-hidden="true" />
      </span>
      <h3 className="mt-3 text-headline text-ink">Link {semester?.name ?? 'this semester'} to a SEMO term</h3>
      <p className="mt-1 text-body text-ink-muted">Then you can search that term&apos;s class schedule and add sections in one tap.</p>

      {status === 'loading' && <p className="mt-4 flex items-center gap-2 text-footnote text-ink-muted"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Loading terms…</p>}
      {status === 'error' && <p role="alert" className="mt-4 text-footnote text-danger">Couldn&apos;t load SEMO terms. Close this and try again.</p>}
      {status === 'ready' && allTerms.length === 0 && <p className="mt-4 text-footnote text-ink-muted">No SEMO terms are available yet. Use manual entry for now.</p>}
      {status === 'ready' && allTerms.length > 0 && terms.length === 0 && (
        <p className="mt-4 text-footnote text-ink-muted">
          SEMO&apos;s class schedule doesn&apos;t include {semester?.name ?? 'this semester'} yet (available: {allTerms.map(term => term.label).join(', ')}).
          Use manual entry, or add a semester for one of those terms to search its classes.
        </p>
      )}
      {status === 'ready' && terms.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="link-term" className="sr-only">SEMO term</label>
          <select
            id="link-term"
            value={chosen}
            onChange={event => setTermCode(event.target.value)}
            className="app-field sm:flex-1"
          >
            {terms.map(term => (
              <option key={term.termCode} value={term.termCode}>{term.label} · {term.sections} sections</option>
            ))}
          </select>
          <button type="button" onClick={handleLink} disabled={isSaving || !chosen} className="app-button-primary disabled:opacity-60">
            {isSaving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            Link term
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-footnote text-danger">{error}</p>}
    </div>
  )
}

function TermMismatchNotice({ semester, term, onUnlink }) {
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState(null)

  const handleUnlink = async () => {
    setIsSaving(true)
    setError(null)
    const { error: unlinkError } = (await onUnlink()) ?? {}
    setIsSaving(false)
    if (unlinkError) setError(mapPlanError(unlinkError))
  }

  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
        <AlertTriangle size={20} aria-hidden="true" />
      </span>
      <h3 className="mt-3 text-headline text-ink">{semester.name} is linked to SEMO&apos;s {term.label} term</h3>
      <p className="mt-1 text-body text-ink-muted">
        Its classes would be added to {semester.name}. Unlink the term, then add {term.label} classes to a {term.label} semester.
        Classes already added from it stay here until you remove them.
      </p>
      <button type="button" onClick={handleUnlink} disabled={isSaving} className="app-button-primary mt-4 disabled:opacity-60">
        {isSaving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        Unlink {term.label}
      </button>
      {error && <p role="alert" className="mt-2 text-footnote text-danger">{error}</p>}
    </div>
  )
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

/*
 * The term's classes as section cards. With fewer than 2 characters typed it lists every course in the term;
 * typing searches instead. Either way it loads a page at a time: the next page starts loading as the end of
 * the list scrolls into view (or with "Show more classes").
 */
function SearchPanel({ semester, courses, onAddSection, focusOnMount = false }) {
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)
  const endRef = useRef(null)
  const scrollRef = useRef(null)
  const loadMoreRef = useRef(null)
  useEffect(() => {
    if (focusOnMount) inputRef.current?.focus()
  }, [focusOnMount])
  const {
    results, isSearch, status, retry, hasMore, loadMore, isLoadingMore, loadMoreFailed,
  } = useCatalogSearch(semester.termCode, query)
  const [adding, setAdding] = useState({}) // sectionId -> 'adding' | 'added' | error message
  const plannedCodes = new Set(courses.map(course => course.courseCode))
  const cards = flattenSections(results)

  useEffect(() => {
    if (status === 'ready' && scrollRef.current) scrollRef.current.scrollTop = 0
  }, [query, status])

  // Load the next page once the end of the list is near (400px early, so scrolling rarely waits).
  useEffect(() => {
    loadMoreRef.current = loadMore
  })
  useEffect(() => {
    const end = endRef.current
    if (!end || !hasMore || loadMoreFailed || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) loadMoreRef.current?.()
    }, { root: scrollRef.current, rootMargin: '400px 0px' })
    observer.observe(end)
    return () => observer.disconnect()
  }, [hasMore, loadMoreFailed, cards.length])

  const handleAdd = async (course, section) => {
    const limitError = creditLimitError(semester, courses, section.credits)
    if (limitError) {
      setAdding(previous => ({ ...previous, [section.sectionId]: limitError }))
      return
    }
    setAdding(previous => ({ ...previous, [section.sectionId]: 'adding' }))
    const { error } = await onAddSection(course, section)
    setAdding(previous => ({ ...previous, [section.sectionId]: error ? mapPlanError(error) : 'added' }))
  }

  let statusText = ''
  if (status === 'loading') statusText = isSearch ? 'Searching…' : `Loading ${semester.name} classes…`
  else if (status === 'ready' && cards.length === 0) {
    statusText = isSearch ? `No ${semester.name} classes match “${query.trim()}”.` : `SEMO's schedule has no ${semester.name} classes yet.`
  } else if (status === 'ready' && isSearch && hasMore) statusText = `${plural(cards.length, 'section')} so far. Scroll for more.`
  else if (status === 'ready' && isSearch) statusText = `${plural(cards.length, 'section')} in ${plural(results.length, 'course')}`

  return (
    // Only the list below the search box scrolls (the sheet holds still on this tab), so search stays in reach.
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="relative shrink-0">
        <label htmlFor="catalog-query" className="sr-only">Search the SEMO class schedule</label>
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
        <input
          ref={inputRef}
          id="catalog-query"
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={`Search ${semester.name} classes`}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          className="app-field pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
          data-autofocus
        />
        {status === 'loading' && <Loader2 size={17} aria-hidden="true" className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-ink-faint" />}
        {status !== 'loading' && query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-fill">
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Always rendered so screen readers hear updates; takes no space while empty. */}
      <p aria-live="polite" className="shrink-0 px-1 text-footnote text-ink-muted empty:sr-only" data-testid="catalog-status">{statusText}</p>

      {status === 'error' && (
        <div role="alert" className="shrink-0 rounded-row border border-danger/20 bg-danger-soft p-3 text-footnote text-danger">
          {isSearch ? "Couldn't search the catalog." : "Couldn't load the class list."}{' '}
          <button type="button" onClick={retry} className="font-semibold underline">Try again</button>
        </div>
      )}

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain">
        {cards.length > 0 && (
          <ul
            className={`space-y-3 transition-opacity ${status === 'loading' ? 'opacity-60' : ''}`}
            aria-label={isSearch ? 'Search results' : `${semester.name} classes`}
          >
            {cards.map(({ course, section }) => (
              <CatalogSectionCard
                key={section.sectionId}
                course={course}
                section={section}
                semester={semester}
                courses={courses}
                state={adding[section.sectionId]}
                alreadyPlanned={plannedCodes.has(course.courseCode)}
                onAdd={() => handleAdd(course, section)}
              />
            ))}
          </ul>
        )}

        {status === 'ready' && hasMore && (
          <div ref={endRef} className="flex justify-center">
            {loadMoreFailed ? (
              <p role="alert" className="text-footnote text-danger">
                Couldn&apos;t load more classes.{' '}
                <button type="button" onClick={loadMore} className="font-semibold underline">Try again</button>
              </p>
            ) : (
              <button type="button" onClick={loadMore} disabled={isLoadingMore} className="app-button-secondary disabled:opacity-60">
                {isLoadingMore && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                {isLoadingMore ? 'Loading more…' : 'Show more classes'}
              </button>
            )}
          </div>
        )}

        <p className="px-1 text-caption text-ink-muted">
          From SEMO&apos;s public class schedule. Adding a section plans it here only. It does not register you,
          and seats aren&apos;t guaranteed.
        </p>
      </div>
    </div>
  )
}
